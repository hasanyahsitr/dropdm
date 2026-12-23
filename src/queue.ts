import { type Account, type Env, get, sealBatch, unseal } from './storage'
import { now, valid } from './contacts'
import type { Detail } from './webhook-log'

type Item<T> = { recipient: string; stop: boolean; event: T }
type Job = { id: number; receipt: number; body: string; created: number }
const scope = (account: string, receipt: number) => 'dropdm:queue:v1:' + account + ':' + receipt
const cooldown = "coalesce((SELECT CAST(value AS INTEGER) FROM settings WHERE key='queue_until'),0)"
const pressure = "EXISTS(SELECT 1 FROM daily_usage WHERE day=date('now') AND (writes>=80000 OR reads>=4000000 OR requests>=80000))"

// All events (and any immediate suppression markers) are durable before HTTP 200.
// Only the worker processing the event can access the encrypted message text.
export async function enqueue<T>(auth: Account, receipt: number, origin: string, items: Item<T>[]) {
  const { env } = auth, db = env.DB
  const bodies = await sealBatch(env, scope(auth.account, receipt), items.map(({ event }) => ({ origin, event })))
  const inserts = items.map(({ recipient }, i) =>
    db.prepare('INSERT INTO delivery_queue(receipt,recipient,body) VALUES(?,?,?) RETURNING id')
      .bind(receipt, recipient, bodies[i]))
  const stops = items.filter(i => i.stop && valid(i.recipient)).map(i =>
    db.prepare('INSERT OR IGNORE INTO opt_outs(user_id) VALUES(?)').bind(i.recipient))
  const rows = await db.batch<{ id: number }>([...inserts, ...stops])
  return inserts.map((_, i) => rows[i].results[0].id)
}

// D1 serializes this conditional update. A claimed event is never replayed after
// an interrupted POST, even if the response from Meta never reached the worker.
async function take(db: D1Database, id: number, stop: boolean) {
  return db.prepare(`UPDATE delivery_queue SET state='working',started=unixepoch()
    WHERE id=? AND state='ready' AND created>unixepoch()-900 AND (? OR (
      ${cooldown}<=unixepoch()
      AND (SELECT COUNT(*) FROM delivery_queue WHERE state='working') <
          CASE WHEN ${pressure} THEN 2 ELSE 6 END
      AND NOT EXISTS(SELECT 1 FROM delivery_queue prior
        WHERE prior.recipient=delivery_queue.recipient AND prior.id<delivery_queue.id
        AND prior.state IN ('ready','working'))
    )) RETURNING id,receipt,body,created`).bind(id, Number(stop)).first<Job>()
}

async function complete(db: D1Database, job: Job, detail: Detail) {
  const issue = ['process_error','send_error'].includes(detail.result)
  const clean = issue
    ? db.prepare("UPDATE delivery_queue SET state='review',body='',recipient='',issue=? WHERE id=? AND state='working'")
      .bind(detail.reason || detail.result, job.id)
    : db.prepare("DELETE FROM delivery_queue WHERE id=? AND state='working'").bind(job.id)
  // The short-lived webhook receipt can rotate out before a queued job runs.
  await db.batch([
    clean,
    db.prepare(`UPDATE webhook_logs SET
      details=CASE WHEN json_array_length(details)<20 THEN json_insert(details,'$[#]',json(?)) ELSE details END,
      result=CASE WHEN result IN ('process_error','send_error') THEN result
                  WHEN ? OR ?='sent' OR result='pending' THEN ? ELSE result END
      WHERE id=?`).bind(JSON.stringify(detail), Number(issue), detail.result, detail.result, job.receipt),
  ])
}

export async function consume<T>(
  auth: Account, id: number, stop: boolean,
  process: (event: T, origin: string) => Promise<Detail>,
) {
  const env = auth.env
  let job = await take(env.DB, id, stop)
  // Short contention stays off the response path. Leave overflow for cron.
  for (let retry = 0; !job && retry < 6; retry++) {
    if (Number(await get(env.DB, 'queue_until')) > now()) return
    await new Promise(resolve => setTimeout(resolve, 80 * 2 ** retry + Math.random() * 70))
    job = await take(env.DB, id, stop)
  }
  if (!job) return
  let detail: Detail
  try {
    const data = await unseal<{ origin: string; event: T }>(env, scope(auth.account, job.receipt), job.body)
    detail = await process(data.event, data.origin)
  } catch {
    detail = { event: 'entry', result: 'process_error' }
  }
  await complete(env.DB, job, detail)
}

export async function maintain(db: D1Database) {
  const stale = "(state='working' AND started<=unixepoch()-300) OR (state='ready' AND created<=unixepoch()-900)"
  const results = await db.batch<{ id: number }>([
    db.prepare(`UPDATE webhook_logs SET result='interrupted' WHERE id IN
      (SELECT receipt FROM delivery_queue WHERE ${stale})`),
    db.prepare(`UPDATE delivery_queue SET issue=CASE WHEN state='working' THEN 'interrupted' ELSE 'stale' END,
      state='review',body='',recipient='' WHERE ${stale}`),
    db.prepare("DELETE FROM delivery_queue WHERE state='review' AND created<unixepoch()-86400"),
    db.prepare(`SELECT id FROM delivery_queue q WHERE state='ready' AND ${cooldown}<=unixepoch()
      AND NOT EXISTS(SELECT 1 FROM delivery_queue p WHERE p.recipient=q.recipient AND p.state='working')
      ORDER BY id LIMIT 6`),
  ])
  return results[3].results.map(row => row.id)
}

export async function queueInfo(env: Env) {
  const rows = await env.DB.batch<Record<string, string | number | null>>([
    env.DB.prepare(`SELECT COUNT(*) FILTER(WHERE state='ready') AS ready,
      COUNT(*) FILTER(WHERE state='working') AS working, COUNT(*) FILTER(WHERE state='review') AS review,
      min(created) FILTER(WHERE state='ready') AS oldest, ${cooldown} AS until, ${pressure} AS pressure
      FROM delivery_queue`),
    env.DB.prepare("SELECT receipt,created,issue FROM delivery_queue WHERE state='review' ORDER BY id DESC LIMIT 5"),
  ])
  return { ...rows[0].results[0], issues: rows[1].results }
}

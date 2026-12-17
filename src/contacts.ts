import { field, Invalid } from './automations'
import { transmit } from './graph'
import { readAccount, type Env } from './storage'

export const now = () => Math.floor(Date.now() / 1000)
export const valid = (s: unknown): s is string => typeof s === 'string' && /^\d{1,40}$/.test(s)
export async function blocked(db: D1Database, user: string) {
  const row = await db
    .prepare(
      "SELECT 'opt_out' AS reason FROM opt_outs WHERE user_id=? UNION ALL SELECT 'paused' FROM contacts WHERE user_id=? AND paused=1 LIMIT 1",
    )
    .bind(user, user)
    .first<string>('reason')
  return row
}

export async function touch(db: D1Database, user: string, name = '', instant = 0, tag = '') {
  const update = db
    .prepare(
      `INSERT INTO contacts(user_id,username,last_in,tags) VALUES(?,?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET updated=unixepoch(),last_in=max(last_in,excluded.last_in),
    username=coalesce(nullif(excluded.username,''),username),
    tags=contacts.tags`,
    )
    .bind(user, name, instant, '')
  if (!tag) {
    await update.run()
    return false
  }
  const [, change] = await db.batch([
    update,
    db
      .prepare(
        `UPDATE contacts SET tags=trim(tags||','||?,',') WHERE user_id=? AND instr(','||tags||',',','||?||',')=0 AND length(trim(tags||','||?,','))<=500`,
      )
      .bind(tag, user, tag, tag),
  ])
  return !!change.meta.changes
}
export async function remember(
  db: D1Database,
  user: string,
  direction: string,
  text: string,
  mid?: string,
  extra?: string,
) {
  const [r] = await db.batch([
    db
      .prepare('INSERT OR IGNORE INTO inbox(user_id,direction,content,mid) VALUES(?,?,?,?)')
      .bind(user, direction, text.slice(0, 1000), mid || null),
    db
      .prepare(
        'DELETE FROM inbox WHERE user_id=? AND id < (SELECT id FROM inbox WHERE user_id=? ORDER BY id DESC LIMIT 1 OFFSET 49)',
      )
      .bind(user, user),
    ...(extra ? [
      db.prepare('INSERT INTO extra_sends(user_id,kind) VALUES(?,?)').bind(user, extra),
      db.prepare('UPDATE contacts SET updated=unixepoch() WHERE user_id=?').bind(user),
    ] : []),
  ])
  return !!r.meta.changes
}

export const contacts = async (db: D1Database, offset = 0, user?: string) =>
  (
    await db
      .prepare(
        `SELECT c.*,o.user_id IS NOT NULL AS stopped,
 i.content AS last_message,i.created_at AS last_at,i.direction AS last_direction,i.id AS last_id,
 coalesce(n.note,'') AS note,
 (SELECT count(*) FROM inbox WHERE user_id=c.user_id AND direction='in' AND id>coalesce(n.read_id,0)) AS unread
 FROM contacts c LEFT JOIN opt_outs o USING(user_id)
 LEFT JOIN contact_info n USING(user_id)
 LEFT JOIN inbox i ON i.id=(SELECT id FROM inbox WHERE user_id=c.user_id ORDER BY id DESC LIMIT 1)
 ${user ? 'WHERE c.user_id=?' : ''} ORDER BY coalesce(i.created_at,c.updated) DESC,i.id DESC,c.user_id LIMIT 100 OFFSET ?`,
      )
      .bind(...(user ? [user, offset] : [offset]))
      .all()
  ).results

export async function thread(db: D1Database, user: string) {
  if (!valid(user)) throw new Invalid()
  return (
    await db
      .prepare(
        'SELECT id,direction,content,created_at FROM inbox WHERE user_id=? ORDER BY id DESC LIMIT 50',
      )
      .bind(user)
      .all()
  ).results.reverse()
}
export async function editContact(db: D1Database, user: string, data: Record<string, unknown>) {
  if (!valid(user)) throw new Invalid()
  const sets: string[] = []
  const values: (string | number)[] = []
  if ('paused' in data) {
    if (typeof data.paused !== 'boolean') throw new Invalid()
    sets.push('paused=?')
    values.push(Number(data.paused))
  }
  if ('tags' in data) {
    sets.push('tags=?')
    values.push(field(data.tags, 500, true))
  }
  if ('fields' in data) {
    const fields = field(data.fields, 1000, true)
    if (fields && fields.split('\n').some((line) => line.trim() && !/^[^=]+=.+/.test(line)))
      throw new Invalid()
    sets.push('fields=?')
    values.push(fields)
  }
  const queries = []
  if (sets.length)
    queries.push(db.prepare('UPDATE contacts SET ' + sets.join(',') + ',updated=unixepoch() WHERE user_id=?')
      .bind(...values, user))
  if ('note' in data) queries.push(db.prepare(
    'INSERT INTO contact_info(user_id,note) SELECT user_id,? FROM contacts WHERE user_id=? ON CONFLICT(user_id) DO UPDATE SET note=excluded.note',
  ).bind(field(data.note, 2000, true), user))
  if (data.paused) queries.push(db.prepare(
    "UPDATE journeys SET stage='cancelled',due=NULL WHERE opening IN(SELECT id FROM deliveries WHERE recipient=?) AND due IS NOT NULL",
  ).bind(user))
  if (queries.length) await db.batch(queries)
}

export async function manual(env: Env, user: string, data: Record<string, unknown>) {
  const auth = await readAccount(env)
  const text = field(data.text, 1000)
  if (
    !auth ||
    !valid(user) ||
    !(await env.DB.prepare(
      `SELECT 1 FROM contacts WHERE user_id=? AND last_in>unixepoch()-86400
    AND NOT EXISTS(SELECT 1 FROM opt_outs WHERE user_id=contacts.user_id)`,
    )
      .bind(user)
      .first())
  )
    throw new Invalid()
  await transmit(auth, { id: user }, text)
  await remember(env.DB, user, 'manual', text, undefined, 'manual')
}

export async function insights(db: D1Database) {
  return (
    await db
      .prepare(
        `SELECT l.automation_id AS rule,coalesce(j.variant,'A') AS variant,
  count(*) AS sent,count(j.clicked_at) AS taps,count(j.visited) AS clicks,count(j.destination) AS tracked,
  sum(case when j.public_status='sent' then 1 else 0 end) AS replies
  FROM sent_logs l LEFT JOIN journeys j ON j.opening=l.id
  WHERE l.step=1 AND l.status='sent' GROUP BY l.automation_id,coalesce(j.variant,'A')`,
      )
      .all()
  ).results
}

// Send only selected fields to a user-provided Google Apps Script deployment, on explicit export.
export async function sheets(db: D1Database, data: Record<string, unknown>) {
  const url = field(data.url, 300),
    key = field(data.key, 256)
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url) || key.length < 20)
    throw new Invalid()
  const offset = Number(data.offset)
  if (!Number.isSafeInteger(offset) || offset < 0) throw new Invalid()
  const rows = await db
    .prepare(
      `SELECT c.user_id,c.username,c.tags,c.fields,c.email,c.consent_at
    FROM contacts c LEFT JOIN opt_outs o USING(user_id) WHERE o.user_id IS NULL ORDER BY c.user_id LIMIT 500 OFFSET ?`,
    )
    .bind(offset)
    .all()
  if (!rows.results.length) return { count: 0 }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, rows: rows.results }),
    redirect: 'manual',
    signal: AbortSignal.timeout(15000),
  })
  const location = res.headers.get('location')
  const reply = location?.startsWith('https://script.googleusercontent.com/')
    ? await fetch(location, { redirect: 'error', signal: AbortSignal.timeout(8000) })
    : res
  if (!reply.ok || (await reply.text()).trim() !== 'OK') throw new Invalid()
  return { count: rows.results.length }
}

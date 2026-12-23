import { get, readAccount, set, unseal, seal, type Env } from './storage'
import { Invalid, prepareRule } from './automations'
import { probe } from './graph'
import { valid, now } from './contacts'
import { usage } from './access'
import { queueInfo } from './queue'

export const version = '0.7.0'
export const periods = [0, 30, 90, 180, 365]

export async function health(env: Env, callback: string) {
  const db = env.DB
  const [status, verified, snapshot, last, good, jobs, days, alerts, account, stored] =
    await Promise.all([
      usage(db),
      get(db, 'verified'),
      get(db, 'monitor'),
      db
        .prepare('SELECT signature,result,created_at FROM webhook_logs ORDER BY id DESC LIMIT 1')
        .first(),
      db
        .prepare(
          "SELECT created_at FROM webhook_logs WHERE signature='verified' ORDER BY id DESC LIMIT 1",
        )
        .first('created_at'),
      db
        .prepare('SELECT count(*) AS queued, min(due) AS oldest FROM journeys WHERE due IS NOT NULL')
        .first(),
      get(db, 'retention'),
      get(db, 'alarm'),
      readAccount(env),
      get(db, 'account'),
    ])
  return {
    version,
    protected: !!(await get(db, 'access_pause')),
    usage: status,
    verified: verified === callback,
    monitor: snapshot ? JSON.parse(snapshot) : null,
    last,
    good,
    jobs,
    queue: await queueInfo(env),
    retention: Number(days || 0),
    alert: alerts,
    locked: !!stored && !account,
    configured: !!account,
  }
}

// Read-only. Never change subscriptions or the wizard's last successful state.
export async function monitor(env: Env) {
  const db = env.DB
  const auth = await readAccount(env)
  if (auth) return (await probe(auth)).sample
  const sample = { status: (await get(db, 'account')) ? 'locked' : 'missing', time: now() }
  await set(db, 'monitor', JSON.stringify(sample))
  return sample
}

export async function checkVersion() {
  const res = await fetch('https://raw.githubusercontent.com/hasanyahsitr/dropdm/main/package.json', {
    redirect: 'manual',
    signal: AbortSignal.timeout(5000),
  })
  if (!res.ok) throw new Error('release')
  const latest = (await res.json<{ version: string }>()).version
  if (!/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(latest)) throw new Error('release')
  const rank = (s: string) => s.split('.').reduce((a, b) => a * 100000 + Number(b), 0)
  return { latest, newer: rank(latest) > rank(version) }
}

// All decryptions must succeed before changing any secret. Do not rotate the
// database salt, verify token or OAuth credentials when the password changes.
export async function recover(env: Env, previous: unknown) {
  if (typeof previous !== 'string' || !previous || previous.length > 4096) throw new Invalid()
  const db = env.DB
  const updates = []
  for (const [key, context] of [
    ['account', 'opendm:account:v1'],
    ['integrations', 'dropdm:integrations:v1'],
  ]) {
    const raw = await get(db, key)
    if (!raw) continue
    const data = await unseal({ DB: db, ADMIN_PASSWORD: previous }, context, raw).catch(() => {
      throw new Invalid()
    })
    updates.push(
      db
        .prepare('UPDATE settings SET value=? WHERE key=? AND value=?')
        .bind(await seal(env, context, data), key, raw),
    )
  }
  if (!updates.length) throw new Invalid()
  await db.batch(updates)
}

export async function restore(db: D1Database, data: Record<string, unknown>) {
  const items = data.rules
  if (data.format !== 'dropdm-rules-1' || !Array.isArray(items) || !items.length || items.length > 100)
    throw new Invalid()
  const queries = []
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Invalid()
    queries.push(await prepareRule(db, { ...item, active: false }))
  }
  await db.batch(queries)
  return { restored: items.length }
}

// Retain suppression entries. A contact with a manual pause should never be
// automatically re-enabled by a privacy cleanup.
export async function forget(db: D1Database, user: string, days = 0) {
  if (!valid(user)) throw new Invalid()
  const eligible = days
    ? ` AND NOT EXISTS(SELECT 1 FROM contacts WHERE user_id=?1
    AND (updated>=unixepoch()-${days * 86400} OR paused=1))`
    : ''
  const ids = 'SELECT id FROM deliveries WHERE recipient=?1'
  const sql = [
    'INSERT OR IGNORE INTO opt_outs(user_id) SELECT user_id FROM contacts WHERE user_id=?1 AND paused=1',
    'DELETE FROM reviewed_errors WHERE log_id IN (' + ids + ')',
    'DELETE FROM delivery_queue WHERE recipient=?1 AND state=\'ready\'',
    'DELETE FROM extra_sends WHERE user_id=?1',
    'DELETE FROM contact_info WHERE user_id=?1',
    'DELETE FROM journeys WHERE opening IN (' + ids + ')',
    'DELETE FROM sent_logs WHERE id IN (' + ids + ')',
    'DELETE FROM inbox WHERE user_id=?1',
    'DELETE FROM ai_limits WHERE user_id=?1',
    'DELETE FROM contacts WHERE user_id=?1',
  ]
  await db.batch(sql.map((q) => db.prepare(q + eligible).bind(user)))
}

export async function cleanup(db: D1Database) {
  const days = Number(await get(db, 'retention'))
  if (!periods.includes(days) || !days) return
  const stale = await db
    .prepare(
      'SELECT user_id FROM contacts WHERE paused=0 AND updated<unixepoch()-? ORDER BY updated LIMIT 3',
    )
    .bind(days * 86400)
    .all<{ user_id: string }>()
  for (const person of stale.results) await forget(db, person.user_id, days)
}

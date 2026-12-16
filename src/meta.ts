import { get, set, type Account, type Env, hmac, equal, random, readAccount } from './storage'
import { record, finish, type Detail, type Receipt } from './webhook-log'
import { matches, normalize, type Rule } from './automations'
import type { Context } from 'hono'
import type { App } from './storage'

class MetaError extends Error {}
const describe = (error: unknown) =>
  error instanceof MetaError ? error.message : 'Meta connection failed'
const usesInstagramGraph = (auth: Account) => auth.token.startsWith('IGA')

async function graph(auth: Account, path: string, body?: unknown, trace?: Detail) {
  if (trace) trace.graph = usesInstagramGraph(auth) ? 'instagram' : 'facebook'
  const base = usesInstagramGraph(auth)
    ? 'https://graph.instagram.com/v22.0'
    : 'https://graph.facebook.com/v22.0'
  const res = await fetch(base + '/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + auth.token, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8000),
  })
  if (trace) trace.metaStatus = res.status
  const data = await res.json<{
    error?: { code?: number; error_subcode?: number; message?: string }
    username?: string
    id?: string
    account_type?: string
    success?: boolean
    message_id?: string
  }>()
  if (!res.ok || data.error) {
    if (trace && typeof data.error?.code === 'number') trace.code = data.error.code
    if (trace && typeof data.error?.error_subcode === 'number') trace.subcode = data.error.error_subcode
    const msg = (data.error?.message || res.statusText)
      .replaceAll(auth.token, '***')
      .replaceAll(auth.secret, '***')
    throw new MetaError(('Meta ' + (data.error?.code || res.status) + ' · ' + msg).slice(0, 300))
  }
  return data
}
export async function testConnection(env: Env, auth: Account, url: string) {
  const verified = (await get(env.DB, 'verified')) === url
  let username,
    type,
    subscribed = false,
    error
  await env.DB.prepare("DELETE FROM settings WHERE key='tested'").run()
  try {
    const instagram = usesInstagramGraph(auth)
    const profile = await graph(
      auth,
      instagram ? 'me?fields=id,username,account_type' : auth.account + '?fields=id,username',
    )
    username = profile.username
    type = profile.account_type
    if (!username || !profile.id || (instagram && !type)) throw new MetaError('Profile incomplete')
    if (String(profile.id) !== auth.account) throw new MetaError('Instagram Account ID mismatch')
    if (verified) {
      const result = await graph(
        auth,
        auth.account + '/subscribed_apps?subscribed_fields=comments,messages',
        {},
      )
      subscribed = result.success === true
      if (subscribed) await set(env.DB, 'tested', username)
    }
  } catch (e) {
    error = describe(e)
  }
  return { username, type, verified, subscribed, error, ok: verified && subscribed && !error }
}

type Value = {
  id?: string
  comment_id?: string
  text?: string
  from?: { id?: string; username?: string }
  media?: { id?: string }
}
type Event = {
  sender?: { id?: string }
  message?: { is_echo?: boolean; text?: string; quick_reply?: { payload?: string } }
}
type Change = { field?: string; value?: Value }
type Entry = Change & { id: string; changes?: Change[]; messaging?: Event[] }
type Log = {
  id: number
  automation_id: number
  user_id: string
  username: string
  comment_id: string
  followup: string
  payload: string
}
const valid = (s: unknown): s is string => typeof s === 'string' && /^\d{1,40}$/.test(s)
const stopped = (event: Event) =>
  typeof event.message?.text === 'string' &&
  ['stop', 'durdur'].includes(normalize(event.message.text.trim()))
async function send(db: D1Database, auth: Account, log: Log, trace: Detail, opening?: Rule) {
  trace.log = log.id
  trace.rule = log.automation_id
  const text = (opening?.opening ?? log.followup).replaceAll('{username}', () => log.username)
  const message = opening?.button
    ? { text, quick_replies: [{ content_type: 'text', title: opening.button, payload: log.payload }] }
    : { text }
  let error = null
  try {
    const response = await graph(
      auth,
      auth.account + '/messages',
      {
        recipient: opening ? { comment_id: log.comment_id } : { id: log.user_id },
        message,
      },
      trace,
    )
    if (!response.message_id) throw new MetaError('Missing message_id')
  } catch (e) {
    error = describe(e)
  }
  await db
    .prepare('UPDATE sent_logs SET status=?,error=?,created_at=unixepoch() WHERE id=?')
    .bind(error ? 'error' : 'sent', error, log.id)
    .run()
  return error ? 'send_error' : 'sent'
}

async function comment(db: D1Database, auth: Account, v: Value, trace: Detail) {
  const user = v.from?.id
  const key = valid(v.comment_id) ? 'comment_id' : 'id'
  const commentId = v[key]
  if (!valid(commentId)) return 'comment_id'
  trace.idField = key
  if (!valid(user)) return 'from_id'
  if (user === auth.account) return 'self'
  if (typeof v.text !== 'string' || !v.text.trim()) return 'no_text'
  const media = valid(v.media?.id) ? v.media.id : ''
  const rules = await db
    .prepare('SELECT * FROM automations WHERE active=1 ORDER BY media_id IS NULL,id')
    .all<Rule>()
  if (!rules.results.length) return 'inactive'
  const targets = rules.results.filter((r) => !r.media_id || r.media_id === media)
  if (!targets.length) return 'media'
  const rule = targets.find((r) => matches(r, media, v.text!))
  if (!rule) return 'keyword'
  trace.rule = rule.id
  // Reserve before making the external request. Never retry an uncertain delivery.
  const row = await db
    .prepare(
      `
    INSERT OR IGNORE INTO sent_logs(automation_id,automation_name,comment_id,user_id,username,step,payload,followup)
    SELECT ?,?,?,?,?,1,?,? WHERE NOT EXISTS(SELECT 1 FROM opt_outs WHERE user_id=?)
    RETURNING *
  `,
    )
    .bind(
      rule.id,
      rule.name,
      commentId,
      user,
      typeof v.from?.username === 'string' ? v.from.username : '',
      rule.button ? 'odm_' + random() : null,
      rule.followup,
      user,
    )
    .first<Log>()
  if (row) return send(db, auth, row, trace, rule)
  return (await db.prepare('SELECT 1 FROM opt_outs WHERE user_id=?').bind(user).first())
    ? 'opt_out'
    : 'duplicate'
}

async function reply(db: D1Database, auth: Account, event: Event, trace: Detail) {
  const user = event.sender?.id,
    payload = event.message?.quick_reply?.payload
  if (!event.message || event.message.is_echo || user === auth.account) return 'ignored'
  if (!valid(user)) return 'from_id'
  if (stopped(event)) {
    await db.prepare('INSERT OR IGNORE INTO opt_outs(user_id) VALUES(?)').bind(user).run()
    return 'stop'
  }
  if (typeof payload !== 'string' || !payload) return 'ignored'
  const row = await db
    .prepare(
      `
    INSERT OR IGNORE INTO sent_logs(automation_id,automation_name,comment_id,user_id,username,step,followup)
    SELECT l.automation_id,l.automation_name,l.comment_id,l.user_id,l.username,2,l.followup
    FROM sent_logs l JOIN automations a ON a.id=l.automation_id
    WHERE a.active=1 AND l.user_id=? AND l.payload=? AND l.step=1 AND l.status='sent'
    AND NOT EXISTS(SELECT 1 FROM opt_outs WHERE user_id=?)
    RETURNING *
  `,
    )
    .bind(user, payload, user)
    .first<Log>()
  return row ? send(db, auth, row, trace) : 'no_reply'
}

async function processEntries(db: D1Database, auth: Account, entries: Entry[], id: number | null) {
  const details: Detail[] = []
  async function run(event: Detail['event'], action: (trace: Detail) => Promise<string>) {
    const trace: Detail = { event, result: 'process_error' }
    details.push(trace)
    try {
      trace.result = await action(trace)
    } catch {
      // Do not expose D1 errors, request contents or secrets to the panel.
      console.error('Webhook event processing failed', id, event)
    }
  }
  try {
    const own: Entry[] = []
    for (const entry of entries) {
      if (entry?.id !== auth.account) details.push({ event: 'entry', result: 'account_mismatch' })
      else own.push(entry)
    }
    // Apply every opt-out before any possible delivery in the same batch.
    const events = own.flatMap((e) => (Array.isArray(e.messaging) ? e.messaging : [])).filter(Boolean)
    for (const event of [...events.filter(stopped), ...events.filter((e) => !stopped(e))]) {
      await run('messaging', (trace) => reply(db, auth, event, trace))
    }
    for (const entry of own) {
      const changes =
        Array.isArray(entry.changes) && entry.changes.length ? entry.changes : entry.field ? [entry] : []
      if (!changes.length && !entry.messaging?.length) details.push({ event: 'entry', result: 'empty' })
      for (const change of changes) {
        if (change?.field !== 'comments') details.push({ event: 'other', result: 'unsupported' })
        else if (!change.value) details.push({ event: 'comments', result: 'no_value' })
        else await run('comments', (trace) => comment(db, auth, change.value!, trace))
      }
    }
  } catch {
    details.push({ event: 'entry', result: 'process_error' })
  }
  await finish(db, id, details)
}

// V8 exposes the exact source for numeric IDs, including values larger than 2^53.
function preserveIds(key: string, value: unknown, context?: { source?: string }) {
  if ((key !== 'id' && key !== 'comment_id') || typeof value !== 'number') return value
  return context?.source ?? (Number.isSafeInteger(value) ? String(value) : '')
}

export async function webhook(c: Context<App>) {
  const db = c.env.DB
  const receipt: Receipt = { bytes: 0, signature: 'unchecked' }
  async function reject(status: 400 | 403 | 500 | 503, reason: string) {
    await record(db, receipt, status, reason)
    return c.body(null, status)
  }
  try {
    const body = await c.req.arrayBuffer()
    receipt.bytes = body.byteLength
    const auth = await readAccount(c.env)
    if (!auth) return reject(503, 'no_account')
    const signature = c.req.header('X-Hub-Signature-256') || ''
    if (!/^sha256=[0-9a-f]{64}$/i.test(signature)) {
      receipt.signature = signature ? 'malformed' : 'missing'
      return reject(403, 'signature')
    }
    if (!equal(signature.toLowerCase(), 'sha256=' + (await hmac(auth.secret, body)))) {
      receipt.signature = 'mismatch'
      return reject(403, 'signature')
    }
    receipt.signature = 'verified'
    let data
    try {
      data = JSON.parse(new TextDecoder().decode(body), preserveIds)
    } catch {
      return reject(400, 'json')
    }
    const envelopes = Array.isArray(data) ? data : [data]
    if (!envelopes.length || envelopes.some((e) => e?.object !== 'instagram' || !Array.isArray(e.entry)))
      return reject(400, 'envelope')
    const id = await record(db, receipt, 200, 'pending')
    c.executionCtx.waitUntil(
      processEntries(
        db,
        auth,
        envelopes.flatMap((e) => e.entry),
        id,
      ),
    )
    return c.text('EVENT_RECEIVED')
  } catch {
    return reject(500, 'process_error')
  }
}

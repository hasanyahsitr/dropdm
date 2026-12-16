import { get, set, type Account, type Env, hmac, equal, random } from './storage'
import { matches, normalize, type Rule } from './automations'
import type { Context } from 'hono'
import type { App } from './storage'

class MetaError extends Error {}
const describe = (error: unknown) =>
  error instanceof MetaError ? error.message : 'Meta connection failed'
const usesInstagramGraph = (auth: Account) => auth.token.startsWith('IGA')

async function graph(auth: Account, path: string, body?: unknown) {
  const base = usesInstagramGraph(auth)
    ? 'https://graph.instagram.com/v22.0'
    : 'https://graph.facebook.com/v22.0'
  const res = await fetch(base + '/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + auth.token, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8000),
  })
  const data = await res.json<{
    error?: { code?: number; message?: string }
    username?: string
    id?: string
    account_type?: string
    success?: boolean
    message_id?: string
  }>()
  if (!res.ok || data.error) {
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
  text?: string
  from?: { id?: string; username?: string }
  media?: { id?: string }
}
type Event = {
  sender?: { id?: string }
  message?: { is_echo?: boolean; text?: string; quick_reply?: { payload?: string } }
}
type Entry = { id: string; changes?: { field: string; value: Value }[]; messaging?: Event[] }
type Log = {
  id: number
  user_id: string
  username: string
  comment_id: string
  followup: string
  payload: string
}
const valid = (s: unknown): s is string => typeof s === 'string' && /^\d{1,40}$/.test(s)
const stopped = (event: Event) =>
  ['stop', 'durdur'].includes(normalize(event.message?.text?.trim() || ''))
async function send(db: D1Database, auth: Account, log: Log, opening?: Rule) {
  const text = (opening?.opening ?? log.followup).replaceAll('{username}', () => log.username)
  const message = opening?.button
    ? { text, quick_replies: [{ content_type: 'text', title: opening.button, payload: log.payload }] }
    : { text }
  let error = null
  try {
    const response = await graph(auth, auth.account + '/messages', {
      recipient: opening ? { comment_id: log.comment_id } : { id: log.user_id },
      message,
    })
    if (!response.message_id) throw new MetaError('Missing message_id')
  } catch (e) {
    error = describe(e)
  }
  await db
    .prepare('UPDATE sent_logs SET status=?,error=?,created_at=unixepoch() WHERE id=?')
    .bind(error ? 'error' : 'sent', error, log.id)
    .run()
}

async function comment(db: D1Database, auth: Account, v: Value) {
  const user = v.from?.id
  if (!valid(user) || user === auth.account || !valid(v.id) || !v.text) return
  const media = v.media?.id ?? ''
  const rules = await db
    .prepare(
      `SELECT * FROM automations WHERE active=1 AND (media_id IS NULL OR media_id=?)
    ORDER BY media_id IS NULL,id`,
    )
    .bind(media)
    .all<Rule>()
  const rule = rules.results.find((r) => matches(r, media, v.text!))
  if (!rule) return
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
      v.id,
      user,
      v.from?.username || '',
      rule.button ? 'odm_' + random() : null,
      rule.followup,
      user,
    )
    .first<Log>()
  if (row) await send(db, auth, row, rule)
}

async function reply(db: D1Database, auth: Account, event: Event) {
  const user = event.sender?.id,
    payload = event.message?.quick_reply?.payload
  if (!valid(user) || !payload || stopped(event)) return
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
  if (row) await send(db, auth, row)
}

async function processEntries(db: D1Database, auth: Account, entries: Entry[]) {
  const own = entries.filter((e) => String(e.id) === auth.account)
  const events = own
    .flatMap((e) => e.messaging || [])
    .filter((e) => e.message && !e.message.is_echo && e.sender?.id !== auth.account)
  for (const e of events) {
    if (valid(e.sender?.id) && stopped(e))
      await db.prepare('INSERT OR IGNORE INTO opt_outs(user_id) VALUES(?)').bind(e.sender.id).run()
  }
  for (const e of events) await reply(db, auth, e)
  for (const entry of own)
    for (const change of entry.changes || []) {
      if (change.field === 'comments' && change.value) await comment(db, auth, change.value)
    }
}
export async function webhook(c: Context<App>, auth: Account) {
  const body = await c.req.arrayBuffer()
  const signature = c.req.header('X-Hub-Signature-256') || ''
  if (
    !/^sha256=[0-9a-f]{64}$/.test(signature) ||
    !equal(signature, 'sha256=' + (await hmac(auth.secret, body)))
  )
    return c.body(null, 403)
  let data
  try {
    data = JSON.parse(new TextDecoder().decode(body))
  } catch {
    return c.body(null, 400)
  }
  if (data?.object !== 'instagram' || !Array.isArray(data.entry)) return c.body(null, 400)
  c.executionCtx.waitUntil(processEntries(c.env.DB, auth, data.entry))
  return c.text('EVENT_RECEIVED')
}

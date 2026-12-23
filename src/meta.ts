import { enqueue, consume } from './queue'
import { type Account, get, hmac, equal, readAccount, digest, random } from './storage'
import { record, finish, type Detail, type Receipt } from './webhook-log'
import { matches, normalize, list, type Rule } from './automations'
import { valid, blocked, remember, touch, now } from './contacts'
import { type Session, startFlow, continueFlow } from './flows'
import { dispatcher } from './dispatcher'
import { fallback } from './ai'
import { media } from './graph'
import type { Context } from 'hono'
import type { App } from './storage'

type Value = {
  id?: string
  comment_id?: string
  text?: string
  from?: { id?: string; username?: string }
  media?: { id?: string; ad_id?: string }
}
type Referral = { ad_id?: string; ref?: string }
type Event = {
  sender?: { id?: string }
  timestamp?: number
  referral?: Referral
  postback?: { payload?: string; title?: string; mid?: string; referral?: Referral }
  message?: {
    is_echo?: boolean
    text?: string
    mid?: string
    quick_reply?: { payload?: string }
    referral?: Referral
    reply_to?: { story?: unknown }
    attachments?: { type: string }[]
  }
}
type Change = { field?: string; value?: Value & Event }
type Entry = Change & { id: string; changes?: Change[]; messaging?: Event[] }
const stopped = (event: Event) =>
  typeof event.message?.text === 'string' &&
  ['stop', 'durdur'].includes(normalize(event.message.text.trim()))

export async function bindNext(ctx: Session, rules: Rule[]) {
  const pending = rules.filter((r) => r.options.next && !r.media_id)
  if (!pending.length) return
  const posts = await media(ctx.auth)
  for (const r of pending) {
    const start = r.options.next
    const post = posts
      .filter((m) => Date.parse(m.date) > 1000 * start)
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))[0]
    if (!post) continue
    const row = await ctx.db
      .prepare(
        `UPDATE automations SET media_id=?,options=json_set(options,'$.next',0)
       WHERE id=? AND media_id IS NULL AND json_extract(options,'$.next')=? RETURNING media_id`,
      )
      .bind(post.id, r.id, start)
      .first<{ media_id: string }>()
    if (row) {
      r.media_id = row.media_id
      r.options.next = 0
    }
  }
}

async function comment(ctx: Session, v: Value, live: boolean, trace: Detail) {
  if (await get(ctx.db, 'access_pause')) return 'protected'
  const user = v.from?.id
  const key = valid(v.comment_id) ? 'comment_id' : 'id'
  const commentId = v[key]
  if (!valid(commentId)) return 'comment_id'
  trace.idField = key
  if (!valid(user)) return 'from_id'
  if (user === ctx.auth.account) return 'self'
  const text = typeof v.text === 'string' ? v.text : ''
  const id = valid(v.media?.id) ? v.media.id : ''
  const ad = v.media?.ad_id
  const rules = (await list(ctx.db, true)).filter(
    (r) =>
      r.options.trigger === (live ? 'live' : 'comment') ||
      (!live && r.options.trigger === 'ad' && r.keywords === ad),
  )
  if (!rules.length) return 'inactive'
  if (!live)
    await bindNext(ctx, rules).catch(() => {
      trace.mediaError = true
    })
  const targets = rules.filter((r) => !r.options.next && (!r.media_id || r.media_id === id))
  if (!targets.length) return 'media'
  targets.sort(
    (a, b) =>
      Number(!!b.media_id) - Number(!!a.media_id) || Number(!!a.options.any) - Number(!!b.options.any),
  )
  const rule =
    targets.find((r) => r.options.trigger === 'ad') ||
    targets.find((r) => (text.trim() || r.options.any) && matches(r, id, text))
  if (!rule) return text.trim() ? 'keyword' : 'no_text'
  return startFlow(
    ctx,
    rule,
    user,
    typeof v.from?.username === 'string' ? v.from.username : '',
    commentId,
    true,
    trace,
    text,
  )
}

async function reply(ctx: Session, e: Event, trace: Detail) {
  const { db, auth } = ctx,
    user = e.sender?.id,
    msg = e.message,
    post = e.postback
  if ((!msg && !post && !e.referral) || msg?.is_echo || user === auth.account) return 'ignored'
  if (!valid(user)) return 'from_id'
  const text = typeof msg?.text === 'string' ? msg.text.trim() : ''
  if (stopped(e)) {
    await db.batch([
      db.prepare('INSERT OR IGNORE INTO opt_outs(user_id) VALUES(?)').bind(user),
      db
        .prepare(
          "UPDATE journeys SET stage='cancelled',due=NULL WHERE opening IN(SELECT id FROM deliveries WHERE recipient=?) AND (due IS NOT NULL OR stage IN ('email','retry'))",
        )
        .bind(user),
    ])
    if (valid(user)) {
      await touch(db, user)
      await remember(db, user, 'in', text, msg?.mid)
    }
    return 'stop'
  }
  const time = Number(e.timestamp)
  const seconds = Math.floor(time > 1e11 ? time / 1000 : time)
  if (!Number.isSafeInteger(seconds) || seconds <= 0 || seconds > now() + 60) return 'invalid_time'
  const instant = Math.min(now(), seconds)
  const mid = msg?.mid || post?.mid
  const referral = e.referral || msg?.referral || post?.referral
  const status = await blocked(db, user)
  if (status === 'opt_out') return status
  const mention =
    Array.isArray(msg?.attachments) && msg.attachments.some((a) => a?.type === 'story_mention')
  const content = text || post?.title || (mention ? '[Story @]' : referral ? '[Ref]' : '[…]')
  await touch(db, user, '', msg || post ? instant : 0)
  const fresh = await remember(db, user, 'in', content, typeof mid === 'string' ? mid : undefined)
  if (!fresh) return 'duplicate'
  if (status) return status
  if (await get(db, 'access_pause')) return 'protected'
  if (instant <= now() - 86400) return 'expired'
  const payload = msg?.quick_reply?.payload || post?.payload
  if (typeof payload === 'string' && payload.startsWith('odm_'))
    return (await continueFlow(ctx, user, payload, text, instant, trace)) || 'no_reply'
  if (msg?.quick_reply?.payload) return 'ignored'
  let waitingForEmail = false
  if (text) {
    const result = await continueFlow(ctx, user, '', text, instant, trace)
    waitingForEmail = result === 'email_wait'
    if (result && !waitingForEmail) return result
  }
  const rules = await list(db, true)
  const pick = (trigger: string) =>
    rules
      .filter((r) => r.options.trigger === trigger)
      .sort((a, b) => Number(!!a.options.any) - Number(!!b.options.any))
  const match = (trigger: string) => pick(trigger).find((r) => matches(r, '', text))
  let rule: Rule | undefined
  if (referral?.ad_id) rule = pick('ad').find((r) => r.keywords === referral.ad_id)
  if (!rule && referral?.ref) rule = pick('ref').find((r) => r.keywords === referral.ref)
  if (!rule && post) rule = pick('starter').find((r) => post.payload === 'starter_' + r.id)
  if (!rule && mention) rule = match('mention')
  if (!rule && msg?.reply_to?.story) rule = match('story')
  if (!rule && text) rule = match('dm')
  // An explicit keyword can interrupt collection. Never send arbitrary input to AI while waiting.
  if (waitingForEmail) {
    if (!rule || rule.options.any) return 'email_wait'
    await db.prepare("UPDATE journeys SET stage='cancelled' WHERE stage='email' AND opening IN (SELECT id FROM deliveries WHERE recipient=?)").bind(user).run()
  }
  const source = 'dm:' + (await digest(user + ':' + (mid || String(e.timestamp || random()))))
  const name = await db
    .prepare('SELECT username FROM contacts WHERE user_id=?')
    .bind(user)
    .first<string>('username')
  if (!rule && text) {
    const standard = match('default')
    const notify = () =>
      ctx.services?.emit('dm.received', {
        user_id: user,
        username: name || '',
        automation_id: null,
        automation_name: 'DM',
        message: text.slice(0, 500),
      })
    if (
      msg &&
      !post &&
      !mention &&
      !referral &&
      !msg.reply_to?.story &&
      time > 0 &&
      Number.isFinite(time) &&
      time <= Date.now() + 60000
    ) {
      const ai = await fallback(ctx, user, name || '', source, text, instant, trace)
      if (ai) {
        notify()
        return ai
      }
    }
    if (!standard) notify()
    rule = standard
  }
  if (!rule) return 'ignored'
  return startFlow(ctx, rule, user, name || '', source, false, trace, text, instant + 86400)
}

type Task = { kind: 'messaging'; value: Event } | { kind: 'comments'; value: Value; live: boolean }

function splitEntries(entries: Entry[], account: string) {
  const details: Detail[] = []
  const items: { event: Task; recipient: string; stop: boolean }[] = []
  const fields = ['messages', 'messaging_postbacks', 'messaging_referral', 'messaging_referrals']
  const message = (value: Event) => {
    if (!value) return
    const sender = value.sender?.id
    const stop = valid(sender) && sender !== account && !value.message?.is_echo && stopped(value)
    items.push({ event: { kind: 'messaging', value }, recipient: valid(sender) ? sender : '', stop })
  }
  for (const entry of entries) {
    if (entry?.id !== account) {
      details.push({ event: 'entry', result: 'account_mismatch' })
      continue
    }
    if (Array.isArray(entry.messaging)) entry.messaging.forEach(message)
    if (fields.includes(entry.field || '') && entry.value) message(entry.value)
    const changes = Array.isArray(entry.changes) && entry.changes.length
      ? entry.changes : entry.field ? [entry] : []
    if (!changes.length && !entry.messaging?.length) details.push({ event: 'entry', result: 'empty' })
    for (const change of changes) {
      if (fields.includes(change?.field || '')) {
        if (change !== entry && change.value) message(change.value)
      } else if (change?.field !== 'comments' && change?.field !== 'live_comments') {
        details.push({ event: 'other', result: 'unsupported' })
      } else if (!change.value) details.push({ event: 'comments', result: 'no_value' })
      else {
        const user = change.value.from?.id
        items.push({
          event: { kind: 'comments', value: change.value, live: change.field === 'live_comments' },
          recipient: valid(user) ? user : '', stop: false,
        })
      }
    }
  }
  const rank = (i: typeof items[number]) => i.stop ? 0 : i.event.kind === 'messaging' ? 1 : 2
  return { items: items.sort((a, b) => rank(a) - rank(b)), details }
}

export function runQueued(auth: Account, id: number, services: ReturnType<typeof dispatcher>, stop = false) {
  return consume<Task>(auth, id, stop, async (task, origin) => {
    const ctx = { auth, db: auth.env.DB, services, origin }
    const trace: Detail = { event: task.kind, result: 'process_error' }
    try {
      trace.result = task.kind === 'messaging'
        ? await reply(ctx, task.value, trace)
        : await comment(ctx, task.value, task.live, trace)
    } catch {
      console.warn('Webhook processing interrupted', id)
    }
    return trace
  })
}

// V8 exposes the exact source for numeric IDs, including values larger than 2^53.
function preserveIds(key: string, value: unknown, context?: { source?: string }) {
  if ((key !== 'id' && key !== 'comment_id' && key !== 'ad_id') || typeof value !== 'number')
    return value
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
    if (!id) return c.body(null, 503)
    const { items, details } = splitEntries(envelopes.flatMap(e => e.entry), auth.account)
    if (!items.length) await finish(db, id, details)
    else {
      const ids = await enqueue(auth, id, new URL(c.req.url).origin, items)
      const services = dispatcher(c.env, c.executionCtx)
      c.executionCtx.waitUntil((async () => {
        for (const [index, job] of ids.entries()) {
          if ((c.env.queries?.() || 0) > 17) break
          await runQueued(auth, job, services, items[index].stop)
        }
      })())
    }
    return c.text('EVENT_RECEIVED')
  } catch {
    return reject(500, 'process_error')
  }
}

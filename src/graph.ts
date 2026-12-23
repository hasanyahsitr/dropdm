import { classify, pause, report } from './access'
import { get, set, type Account, type Env } from './storage'
import type { Detail } from './webhook-log'
type Media = {
  id: string
  caption?: string
  media_type: string
  media_product_type?: string
  timestamp: string
  thumbnail_url?: string
  media_url?: string
}

class MetaError extends Error {}
class Throttled extends MetaError {
  constructor(
    message: string,
    readonly delay: number,
  ) {
    super(message)
  }
}
export const describe = (error: unknown) =>
  error instanceof MetaError ? error.message : 'Meta connection failed'
const usesInstagramGraph = (auth: Account) => auth.token.startsWith('IGA')

export async function graph(auth: Account, path: string, body?: unknown, trace?: Detail) {
  if (await get(auth.env.DB, 'access_pause')) throw new MetaError('Meta · protection active')
  return requestGraph(auth, path, body, trace)
}

async function requestGraph(
  auth: Account,
  path: string,
  body?: unknown,
  trace?: Detail,
  mode: 'normal' | 'probe' | 'portrait' = 'normal',
) {
  if (trace) trace.graph = usesInstagramGraph(auth) ? 'instagram' : 'facebook'
  const base = usesInstagramGraph(auth)
    ? 'https://graph.instagram.com/v22.0'
    : 'https://graph.facebook.com/v22.0'
  const res = await fetch(base + '/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + auth.token, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(mode === 'portrait' ? 4000 : 8000),
  })
  if (trace) trace.metaStatus = res.status
  const data = await res.json<{
    error?: { code?: number; error_subcode?: number; message?: string }
    data?: Media[]
    is_user_follow_business?: boolean
    username?: string
    profile_pic?: string | null
    id?: string
    account_type?: string
    success?: boolean
    result?: string
    message_id?: string
  }>()
  if (!res.ok || data.error) {
    if (trace && typeof data.error?.code === 'number') trace.code = data.error.code
    if (trace && typeof data.error?.error_subcode === 'number') trace.subcode = data.error.error_subcode
    const msg = (data.error?.message || res.statusText)
      .replaceAll(auth.token, '***')
      .replaceAll(auth.secret, '***')
    const detail = ('Meta ' + (data.error?.code || res.status) + ' · ' + msg).slice(0, 300)
    const code = data.error?.code || res.status
    const reason = classify(code, msg)
    // Permission errors may be specific to just one recipient or optional field.
    if (trace) trace.reason = reason
    if (mode === 'normal' && (reason === 'blocked' || reason === 'token'))
      await pause(auth.env, reason, code)
    // Never replay an ambiguous POST (timeout, 5xx or missing message id).
    const delay = Number(res.headers.get('Retry-After') ?? 1)
    if (mode === 'normal' && body && (res.status === 429 || reason === 'limit')) {
      const seconds = Number.isFinite(delay) && delay > 0 && res.headers.has('Retry-After')
        ? Math.min(86400, Math.ceil(delay)) : res.status === 429 && !trace?.retried ? 1 : 60
      await auth.env.DB.prepare(`INSERT INTO settings(key,value) VALUES('queue_until',unixepoch()+?)
        ON CONFLICT(key) DO UPDATE SET value=excluded.value
        WHERE CAST(settings.value AS INTEGER)<CAST(excluded.value AS INTEGER)`).bind(seconds).run()
    }
    if (res.status === 429 && data.error && !data.message_id && delay >= 0 && delay <= 2)
      throw new Throttled(detail, Math.max(1, delay))
    throw new MetaError(detail)
  }
  return data
}

// Profile visibility is recipient-specific. A failed photo lookup must never pause DMs.
export async function portrait(auth: Account, user: string) {
  if (await get(auth.env.DB, 'access_pause')) return { url: '', backoff: true }
  const trace: Detail = { event: 'entry', result: 'portrait' }
  try {
    const { profile_pic } = await requestGraph(auth, user + '?fields=profile_pic', undefined, trace, 'portrait')
    const allowed = typeof profile_pic === 'string' && /^https:\/\/[\w.-]+\.(cdninstagram\.com|fbcdn\.net)\//i.test(profile_pic)
    return { url: allowed ? profile_pic : '' }
  } catch {
    // Stop this tab's background lookups on network or account-wide errors.
    return { url: '', backoff: !['permission', 'parameter'].includes(trace.reason || '') }
  }
}

export async function probe(auth: Account) {
  const { env } = auth
  const prior = await get(env.DB, 'access_pause')
  const instagram = usesInstagramGraph(auth)
  const trace: Detail = { event: 'entry', result: 'profile' }
  try {
    // Only an explicit check or the hourly probe may bypass the protection.
    const profile = await requestGraph(
      auth,
      instagram ? 'me?fields=id,username,account_type' : auth.account + '?fields=id,username',
      undefined,
      trace,
      'probe',
    )
    if (!profile.username || !profile.id || (instagram && !profile.account_type))
      throw new MetaError('Profile incomplete')
    if (String(profile.id) !== auth.account) throw new MetaError('Instagram Account ID mismatch')
    if (prior)
      await env.DB.prepare("DELETE FROM settings WHERE key='access_pause' AND value=?")
        .bind(prior)
        .run()
    if (await get(env.DB, 'access_pause')) throw new MetaError('Meta · protection active')
    return { sample: await report(env, 'ok'), username: profile.username, type: profile.account_type }
  } catch (e) {
    const error = describe(e)
    const code = trace.code || (trace.metaStatus && trace.metaStatus >= 400 ? trace.metaStatus : undefined)
    const status = trace.reason || (error.includes('mismatch') ? 'account' : 'unreachable')
    if (code && ['blocked','token','permission'].includes(status)) await pause(env, status, code, false)
    return { sample: await report(env, status, code), error }
  }
}

export async function testConnection(env: Env, auth: Account, url: string) {
  const verified = (await get(env.DB, 'verified')) === url
  const profile = await probe(auth)
  const { username, type } = profile
  let subscribed = false
  let error = profile.error
  const trace: Detail = { event: 'entry', result: 'subscription' }
  try {
    if (verified && username) {
      const result = await graph(
        auth,
        auth.account +
          '/subscribed_apps?subscribed_fields=' +
          ((await get(env.DB, 'subscriptions')) || 'comments,messages'),
        {},
        trace,
      )
      subscribed = result.success === true
      if (subscribed) await set(env.DB, 'tested', username)
      else error = 'Subscription not confirmed'
    }
  } catch (e) {
    error = describe(e)
  }
  if (verified) await set(env.DB, 'test_failed', subscribed && !error ? '0' : '1')
  const failure = error ? {
    stage: username ? 'subscription' : 'profile',
    reason: username ? trace.reason || 'subscription' : profile.sample.status,
    code: username ? trace.code : profile.sample.code,
  } : undefined
  return { username, type, verified, subscribed, error, ok: verified && subscribed && !error, ...failure }
}

export async function recentMedia(auth: Account) {
  const data = await graph(
    auth,
    auth.account +
      '/media?fields=id,media_type,media_product_type,thumbnail_url,media_url,timestamp,caption&limit=10',
  )
  if (!Array.isArray(data.data)) throw new MetaError('Media list unavailable')
  return data.data.slice(0, 10)
}
export async function media(auth: Account) {
  return (await recentMedia(auth)).map((m) => {
    const src = m.media_type === 'VIDEO' ? m.thumbnail_url : m.media_url
    return {
      id: m.id,
      type: m.media_product_type === 'REELS' ? 'Reels' : m.media_type,
      date: m.timestamp,
      caption: (m.caption || '').slice(0, 90),
      cover: src && /^https:\/\/[\w.-]+\.(cdninstagram\.com|fbcdn\.net)\//i.test(src) ? src : '',
    }
  })
}
export async function transmit(
  auth: Account,
  recipient: { id: string } | { comment_id: string },
  text: string,
  buttons: { title: string; payload: string }[] = [],
  trace?: Detail,
  canRetry?: () => Promise<boolean>,
) {
  const message = buttons.length
    ? { text, quick_replies: buttons.map((b) => ({ content_type: 'text', ...b })) }
    : { text }
  const send = () => graph(auth, auth.account + '/messages', { recipient, message }, trace)
  const response = await send().catch(async (error) => {
    if (!(error instanceof Throttled) || !canRetry) throw error
    await new Promise((resolve) => setTimeout(resolve, error.delay * 1000))
    if (!(await canRetry())) throw new MetaError('Retry cancelled')
    if (trace) trace.retried = true
    return send()
  })
  if (!response.message_id) throw new MetaError('Missing message_id')
  return response.message_id
}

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
    data?: Media[]
    is_user_follow_business?: boolean
    username?: string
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
    // Never replay an ambiguous POST (timeout, 5xx or missing message id).
    const delay = Number(res.headers.get('Retry-After') ?? 1)
    if (res.status === 429 && data.error && !data.message_id && delay >= 0 && delay <= 2)
      throw new Throttled(detail, Math.max(1, delay))
    throw new MetaError(detail)
  }
  return data
}
export async function testConnection(env: Env, auth: Account, url: string) {
  const verified = (await get(env.DB, 'verified')) === url
  let username,
    type,
    subscribed = false,
    error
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
        auth.account +
          '/subscribed_apps?subscribed_fields=' +
          ((await get(env.DB, 'subscriptions')) || 'comments,messages'),
        {},
      )
      subscribed = result.success === true
      if (subscribed) await set(env.DB, 'tested', username)
    }
  } catch (e) {
    error = describe(e)
  }
  if (verified) await set(env.DB, 'test_failed', subscribed && !error ? '0' : '1')
  return { username, type, verified, subscribed, error, ok: verified && subscribed && !error }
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

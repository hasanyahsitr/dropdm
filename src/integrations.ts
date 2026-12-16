import { graph } from './graph'
import { readAccount } from './storage'
import { field, Invalid, normalize } from './automations'
import { get, set, hmac, random, seal, unseal, type Env } from './storage'

const events = ['automation.triggered', 'button.clicked', 'email.collected', 'tag.added'] as const
export type EventName = (typeof events)[number]
type Hook = { enabled: boolean; url: string; secret: string; events: EventName[]; hot: string }
type Telegram = {
  enabled: boolean
  token: string
  chat: string
  emails: boolean
  filters: string
  alerts?: boolean
}
export type AI = {
  enabled: boolean
  provider: 'gemini' | 'openai' | 'claude' | 'grok'
  key: string
  model: string
  knowledge: string
}
type Config = { hook: Hook; telegram: Telegram; ai: AI }
const defaults = (): Config => ({
  hook: { enabled: false, url: '', secret: '', events: [...events], hot: 'sıcak, hot' },
  telegram: { enabled: false, token: '', chat: '', emails: true, filters: '' },
  ai: { enabled: false, provider: 'gemini', key: '', model: '', knowledge: '' },
})
const context = 'dropdm:integrations:v1'
export function isProvider(value: unknown): value is AI['provider'] {
  return value === 'gemini' || value === 'openai' || value === 'claude' || value === 'grok'
}
export function validModel(provider: AI['provider'], model: string) {
  return (
    model.length <= 160 &&
    (provider === 'openai' ? /^[a-zA-Z0-9._:-]+$/.test(model) : /^[a-zA-Z0-9._-]+$/.test(model))
  )
}
export async function readConfig(env: Env): Promise<Config> {
  const value = await get(env.DB, 'integrations')
  return value ? unseal<Config>(env, context, value) : defaults()
}
export function masked({ hook, telegram, ai }: Config) {
  return {
    hook: { ...hook, url: '', secret: '', hasUrl: !!hook.url, hasSecret: !!hook.secret },
    telegram: { ...telegram, token: '', hasToken: !!telegram.token },
    ai: { ...ai, key: '', hasKey: !!ai.key },
  }
}
function validURL(raw: string) {
  if (!URL.canParse(raw)) return false
  const { protocol, hostname, username, password, hash } = new URL(raw)
  return (
    protocol === 'https:' &&
    !username &&
    !password &&
    !hash &&
    /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(hostname) &&
    !/(^|\.)(localhost|internal|local|lan|home)$/i.test(hostname)
  )
}
export async function configure(env: Env, body: Record<string, unknown>) {
  const cfg = await readConfig(env)
  const enabled = body.enabled
  if (typeof enabled !== 'boolean') throw new Invalid()
  const str = (key: string, n: number) => field(body[key], n, true)
  if (body.kind === 'hook') {
    const url = str('url', 2048) || cfg.hook.url
    const secret = body.clearSecret === true ? '' : str('secret', 512) || cfg.hook.secret
    const selected = body.events
    const hot = str('hot', 500)
    if (
      (url && !validURL(url)) ||
      !Array.isArray(selected) ||
      selected.some((x) => !events.includes(x)) ||
      (enabled && (!url || !selected.length || (selected.includes('tag.added') && !hot)))
    )
      throw new Invalid()
    cfg.hook = { enabled, url, secret, events: selected, hot }
  } else if (body.kind === 'telegram') {
    const token = str('token', 256) || cfg.telegram.token
    const chat = str('chat', 80),
      filters = str('filters', 500),
      emails = body.emails === true
    if (
      (token && !/^\d+:[A-Za-z0-9_-]+$/.test(token)) ||
      (chat && !/^(-?\d+|@[\w]{5,})$/.test(chat)) ||
      (enabled && (!token || !chat || (!filters && !emails && body.alerts !== true)))
    )
      throw new Invalid()
    cfg.telegram = { enabled, token, chat, emails, filters, alerts: body.alerts === true }
  } else if (body.kind === 'ai') {
    const provider = body.provider,
      key = str('key', 512) || (provider === cfg.ai.provider ? cfg.ai.key : '')
    const knowledge = str('knowledge', 4000),
      model = str('model', 160)
    if (
      !isProvider(provider) ||
      (model && !validModel(provider, model)) ||
      (enabled && (!key || !model || !knowledge))
    )
      throw new Invalid()
    cfg.ai = { enabled, provider, key, model, knowledge }
  } else throw new Invalid()
  await set(env.DB, 'integrations', await seal(env, context, cfg))
  return masked(cfg)
}

async function post(url: string, body: string, extra: Record<string, string> = {}, retryHook = false) {
  const res = await fetch(url, {
    method: 'POST',
    redirect: 'manual',
    signal: AbortSignal.timeout(6000),
    headers: { 'Content-Type': 'application/json', ...extra },
    body,
  })
  if (retryHook && (res.status === 429 || res.status >= 500)) {
    const delay = Number(res.headers.get('Retry-After') ?? 1)
    if (delay >= 0 && delay <= 2) {
      await new Promise((resolve) => setTimeout(resolve, Math.max(1, delay) * 1000))
      return post(url, body, extra, false)
    }
  }
  if (!res.ok) throw new Error('delivery')
  return res
}
async function sendHook(h: Hook, payload: object) {
  const body = JSON.stringify({ id: random(), timestamp: new Date().toISOString(), ...payload })
  const headers: Record<string, string> = {}
  if (h.secret) headers['X-DropDM-Signature'] = 'sha256=' + (await hmac(h.secret, body))
  await post(h.url, body, headers, true)
}
export async function telegram(t: Telegram, text: string) {
  const res = await post(
    'https://api.telegram.org/bot' + t.token + '/sendMessage',
    JSON.stringify({
      chat_id: t.chat,
      text,
      link_preview_options: { is_disabled: true },
    }),
  )
  if (!(await res.json<{ ok?: boolean }>()).ok) throw new Error('telegram')
}
export async function testService(env: Env, kind: unknown) {
  const cfg = await readConfig(env)
  if (kind === 'hook' && cfg.hook.url)
    return sendHook(cfg.hook, { event: 'test', test: true, source: 'DropDM' })
  if (kind === 'telegram' && cfg.telegram.chat && cfg.telegram.token)
    return telegram(cfg.telegram, 'DropDM · Test ✓')
  throw new Invalid()
}

export type SignalData = {
  user_id: string
  username: string
  automation_id: number | null
  automation_name: string
  message: string
  tag?: string
  email?: string
}
export type Dispatcher = {
  emit: (event: EventName | 'dm.received', data: SignalData) => void
  ai: () => Promise<AI | undefined>
}
const split = (v: string) =>
  v
    .split(',')
    .map((s) => normalize(s.trim()))
    .filter(Boolean)
export function dispatcher(env: Env, ctx: Pick<ExecutionContext, 'waitUntil'>): Dispatcher {
  let options: Promise<Config> | undefined
  const config = () => (options ??= readConfig(env))
  async function dispatch(event: EventName | 'dm.received', data: SignalData) {
    const { hook, telegram: t } = await config()
    const tag = normalize(data.tag || '')
    const jobs: Promise<void>[] = []
    if (
      hook.enabled &&
      event !== 'dm.received' &&
      hook.events.includes(event) &&
      (event !== 'tag.added' || split(hook.hot).includes(tag))
    ) {
      jobs.push(
        sendHook(hook, { event, ...data }).catch(() => console.warn('Webhook delivery failed', event)),
      )
    }
    if (t.enabled) {
      const filters = split(t.filters)
      const notify =
        event === 'email.collected'
          ? t.emails
          : event === 'tag.added'
            ? filters.includes(tag)
            : (event === 'automation.triggered' || event === 'dm.received') &&
              filters.some((k) => normalize(data.message).includes(k))
      if (notify) {
        let username = data.username
        if (!username) {
          try {
            const account = await readAccount(env)
            if (account)
              username = (await graph(account, data.user_id + '?fields=username')).username || ''
          } catch {}
        }
        const who = username ? '@' + username : 'IG ' + data.user_id
        const sample = (data.email || data.tag || data.message).replace(/[\r\n]+/g, ' ').slice(0, 220)
        jobs.push(
          telegram(t, ['DropDM · ' + event, who, data.automation_name || 'DM', sample].join('\n')),
        )
      }
    }
    await Promise.all(jobs)
  }
  return {
    emit(event, data) {
      ctx.waitUntil(
        dispatch(event, data).catch(() => console.warn('Integration delivery failed', event)),
      )
    },
    async ai() {
      try {
        return (await config()).ai
      } catch {
        return undefined
      }
    },
  }
}

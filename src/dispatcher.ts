import { graph } from './graph'
import { readAccount, type Env } from './storage'
import { normalize } from './automations'
import { readConfig, sendHook, telegram, type AI, type EventName } from './integrations'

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
  let options: ReturnType<typeof readConfig> | undefined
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

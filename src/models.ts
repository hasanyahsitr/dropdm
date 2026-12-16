import { aiHeaders } from './ai'
import { field, Invalid } from './automations'
import { isProvider, readConfig, validModel, type AI } from './integrations'
import type { Env } from './storage'

const catalogs = {
  gemini: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000',
  openai: 'https://api.openai.com/v1/models',
  claude: 'https://api.anthropic.com/v1/models?limit=100',
  grok: 'https://api.x.ai/v1/language-models',
}

type Model = {
  id?: string
  name?: string
  supportedGenerationMethods?: string[]
  input_modalities?: string[]
  output_modalities?: string[]
}
type Page = {
  data?: Model[]
  models?: Model[]
  nextPageToken?: string
  has_more?: boolean
  last_id?: string
}

// Some catalogs only expose IDs. Avoid generation probes, which can cost money.
function textModel(provider: AI['provider'], row: Model) {
  const id = provider === 'gemini' ? row.name?.replace(/^models\//, '') : row.id
  if (!id || !validModel(provider, id)) return
  if (provider === 'claude') return id
  if (
    /(^|[-_.:])(embed(ding)?|tts|audio|speech|image|imagine|video|realtime|transcribe|live|robotics|moderation|codex|deep-research|computer-use|search|instruct)([-_.:]|$)/i.test(
      id,
    )
  )
    return
  if (provider === 'gemini' && !row.supportedGenerationMethods?.includes('generateContent')) return
  if (provider === 'openai' && !/^(ft:)?(gpt-|chatgpt-|o\d)/i.test(id)) return
  if (
    provider === 'grok' &&
    [row.input_modalities, row.output_modalities].some(
      (modes) => modes && !modes.some((m) => m.toLowerCase() === 'text'),
    )
  )
    return
  return id
}

export async function listModels(env: Env, input: Record<string, unknown>) {
  const provider = input.provider
  if (!isProvider(provider)) throw new Invalid()
  let key = field(input.key, 512, true)
  if (!key) {
    const { ai } = await readConfig(env)
    if (provider !== ai.provider || !ai.key) throw new Invalid()
    key = ai.key
  }
  const ids = new Set<string>()
  const url = new URL(catalogs[provider])
  const signal = AbortSignal.timeout(10000)
  try {
    for (let page = 0; page < 6; page++) {
      const res = await fetch(url, { headers: aiHeaders(provider, key), redirect: 'manual', signal })
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) return { error: 'model_access' }
        if (res.status === 429) return { error: 'model_limit' }
        return { error: 'model_unavailable' }
      }
      const body = await res.json<Page>()
      const rows = provider === 'gemini' || provider === 'grok' ? body.models : body.data
      if (!Array.isArray(rows)) return { error: 'model_unavailable' }
      for (const row of rows) {
        const id = textModel(provider, row)
        if (id && !id.includes(key)) ids.add(id)
      }
      if (provider === 'gemini' && body.nextPageToken)
        url.searchParams.set('pageToken', body.nextPageToken)
      else if (provider === 'claude' && body.has_more && body.last_id)
        url.searchParams.set('after_id', body.last_id)
      else return { models: Array.from(ids).sort((a, b) => a.localeCompare(b)) }
    }
    return { models: Array.from(ids).sort(), partial: true }
  } catch {
    return { error: 'model_unavailable' }
  }
}

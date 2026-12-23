import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare'
import { randomUUID } from 'node:crypto'
import { readdirSync } from 'node:fs'

export const password = randomUUID()
export const external = { hooks: [], telegram: [], ai: [], fail: false }
export const reel = { requests: [], deletes: 0, result: {}, mode: '' }
export const catalogs = []
export const calls = []
export const publicCalls = []
export const following = new Map()
export const exported = []
export const mockToken = 'IGA' + randomUUID()
export const facebookToken = 'EAA' + randomUUID()
export const otherToken = 'other-' + randomUUID()
export function start(measure = false) {
  return new Miniflare(
    convertV4MiniflareOptions({
      modules: [
        ...(measure ? [{ type: 'ESModule', path: 'tests/meter.mjs' }] : []),
        { type: 'ESModule', path: '.smoke/index.js' },
        ...readdirSync('.smoke')
          .filter((f) => /\.(sql|html|css|client)$/.test(f))
          .map((f) => ({ type: 'Text', path: '.smoke/' + f })),
      ],
      compatibilityDate: '2026-10-01',
      bindings: { ADMIN_PASSWORD: password },
      d1Databases: ['DB'],
      outboundService: async (req) => {
        const url = new URL(req.url)
        if (url.href === 'https://raw.githubusercontent.com/hasanyahsitr/dropdm/main/package.json')
          return Response.json({ version: '0.7.1' })
        if (url.href === 'https://test.cdninstagram.com/video.mp4') {
          if (req.headers.has('authorization')) return new Response(null, {status: 403})
          return new Response('0000ftypisom', { headers: { 'Content-Type': 'video/mp4', 'Content-Length': '12' } })
        }
        if (url.origin === 'https://api.openai.com') {
          if (url.pathname === '/v1/files' && req.method === 'POST') {
            const f = await req.formData()
            reel.upload = [f.get('purpose'), f.get('expires_after[seconds]'), f.get('file').name, f.get('file').size]
            return Response.json({id:'file-test'})
          }
          if (url.pathname === '/v1/files/file-test' && req.method === 'DELETE') {
            reel.deletes++
            return Response.json({deleted:true})
          }
          if (url.pathname === '/v1/responses') {
            reel.requests.push({ body: await req.json(), key: req.headers.get('authorization') })
            if (reel.mode === 'denied') return Response.json({error:'private diagnostic'}, {status:403})
            const draft = {
              keyword: 'DROP', name: 'DropDM', opening: 'Merhaba {username}, işte rehber!',
              reply: 'DM kutuna bakabilirsin!', evidence: 'Yoruma DROP yaz', second: 32,
              needsLink: true, ...reel.result,
            }
            return Response.json({status:'completed', output:[
              {type:'video_read_call', call_id:'read', status:reel.mode === 'unread' ? 'incomplete' : 'completed'},
              {type:'video_read_call_output', call_id:'read', status:'completed',
                output:reel.mode === 'missing' ? 'diagnostic' : {audio:{start_seconds:0},frames:[{timestamp_seconds:0}]}},
              {type:'message', content:[{type:'output_text',text:JSON.stringify(draft)}]},
            ]})
          }
        }
        if (url.hostname === 'hook.example') {
          external.hooks.push({
            raw: await req.text(),
            signature: req.headers.get('X-DropDM-Signature'),
          })
          return Response.json({ ok: true })
        }
        if (url.hostname === 'api.telegram.org' && url.pathname.endsWith('/sendMessage')) {
          external.telegram.push(await req.json())
          return Response.json({ ok: true })
        }
        if (
          [
            'api.openai.com',
            'generativelanguage.googleapis.com',
            'api.anthropic.com',
            'api.x.ai',
          ].includes(url.hostname)
        ) {
          if (req.method === 'GET') {
            const key =
              req.headers.get('x-goog-api-key') ||
              req.headers.get('x-api-key') ||
              req.headers.get('authorization')?.replace(/^Bearer /, '')
            catalogs.push({ url: url.href, key })
            if (key === 'denied') return Response.json({ error: key }, { status: 403 })
            if (key === 'limited') return new Response(null, { status: 429 })
            if (key === 'empty') return Response.json({ data: [], models: [] })
            if (
              url.hostname === 'generativelanguage.googleapis.com' &&
              url.pathname === '/v1beta/models' &&
              req.headers.has('x-goog-api-key')
            ) {
              return Response.json(
                url.searchParams.has('pageToken')
                  ? {
                      models: [
                        {
                          name: 'models/gemini-2.5-pro',
                          supportedGenerationMethods: ['generateContent'],
                        },
                      ],
                    }
                  : {
                      models: [
                        {
                          name: 'models/gemini-2.5-flash',
                          supportedGenerationMethods: ['generateContent'],
                        },
                        { name: 'models/gemini-image', supportedGenerationMethods: ['generateContent'] },
                        { name: 'models/text-embedding', supportedGenerationMethods: ['embedContent'] },
                      ],
                      nextPageToken: 'two',
                    },
              )
            }
            if (
              url.hostname === 'api.anthropic.com' &&
              url.pathname === '/v1/models' &&
              req.headers.has('x-api-key') &&
              req.headers.has('anthropic-version')
            )
              return Response.json(
                url.searchParams.has('after_id')
                  ? { data: [{ id: 'claude-sonnet-4-5' }] }
                  : { data: [{ id: 'claude-haiku-4-5' }], has_more: true, last_id: 'claude-haiku-4-5' },
              )
            if (
              req.headers.has('authorization') &&
              url.hostname === 'api.x.ai' &&
              url.pathname === '/v1/language-models'
            )
              return Response.json({
                models: [
                  { id: 'grok-4.7', output_modalities: ['text'] },
                  { id: 'other', output_modalities: ['image'] },
                ],
              })
            if (
              req.headers.has('authorization') &&
              url.hostname === 'api.openai.com' &&
              url.pathname === '/v1/models'
            )
              return Response.json({
                data: [
                  'gpt-4.1-mini',
                  'dall-e-3',
                  'gpt-4o-audio-preview',
                  'o3',
                  'gpt-image-1',
                  'gpt-4.1-mini',
                ].map((id) => ({ id })),
              })
            return new Response(null, { status: 404 })
          }
          external.ai.push({
            body: await req.json(),
            path: url.pathname,
            version: req.headers.get('anthropic-version'),
            key:
              req.headers.get('x-api-key') ||
              req.headers.get('x-goog-api-key') ||
              req.headers.get('authorization'),
          })
          if (url.hostname === 'api.anthropic.com')
            return Response.json({
              content: [
                { type: 'thinking', text: 'hidden' },
                { type: 'text', text: 'Claude answer' },
              ],
            })
          if (url.hostname === 'api.x.ai')
            return Response.json({
              output: [
                { type: 'reasoning' },
                { type: 'message', content: [{ type: 'output_text', text: 'Grok answer' }] },
              ],
            })
          if (external.fail) return new Response(null, { status: 429 })
          return Response.json(
            url.hostname === 'api.openai.com'
              ? { choices: [{ message: { content: 'OpenAI answer' } }] }
              : { candidates: [{ content: { parts: [{ text: 'Gemini answer' }] } }] },
          )
        }
        if (url.hostname === 'script.google.com') {
          exported.push(await req.json())
          return new Response('OK')
        }
        const bearer = req.headers.get('Authorization')
        const instagram = bearer === 'Bearer ' + mockToken
        const facebook = [facebookToken, otherToken].some((token) => bearer === 'Bearer ' + token)
        if (
          !(instagram || facebook) ||
          url.origin !== (instagram ? 'https://graph.instagram.com' : 'https://graph.facebook.com')
        )
          return new Response(null, { status: 401 })
        const profile = instagram
          ? '/v22.0/me?fields=id,username,account_type'
          : '/v22.0/123?fields=id,username'
        external.graphCalls = (external.graphCalls || 0) + 1
        if (external.metaFailure && url.pathname.endsWith(external.metaFailure.path)) {
          const { code, message } = external.metaFailure
          return Response.json({ error: { code, message } }, { status: 400 })
        }
        if (url.search === '?fields=profile_pic' && req.method === 'GET') {
          const user = url.pathname.split('/').pop()
          return Response.json({
            profile_pic: user === '91002' ? 'https://example.com/external.jpg'
              : user === '91003' ? null : 'https://test.cdninstagram.com/' + user + '.jpg',
          })
        }
        if (url.pathname + url.search === profile && external.tokenFailed)
          return Response.json({ error: { code: 190, message: 'Expired' } }, { status: 400 })
        if (url.pathname + url.search === profile && req.method === 'GET')
          return Response.json(
            instagram
              ? { id: '123', username: 'demo', account_type: 'BUSINESS' }
              : { id: '123', username: 'demo' },
          )
        if (
          url.pathname === '/v22.0/123/subscribed_apps' &&
          req.method === 'POST' &&
          [
            'comments,messages',
            'comments,messages,live_comments,messaging_postbacks,messaging_referral',
          ].includes(url.searchParams.get('subscribed_fields'))
        )
          return Response.json({ success: true })
        if (url.pathname === '/v22.0/123/media' && url.searchParams.get('limit') === '10') {
          return Response.json({
            data: Array.from({ length: 10 }, (_, i) => ({
              id: String(1999 - i),
              timestamp: new Date(Date.now() + (i ? -1 : 1) * 60000).toISOString(),
              caption: 'Example ' + i,
              media_type: 'VIDEO',
              media_product_type: 'REELS',
              thumbnail_url: 'https://test.cdninstagram.com/test.jpg',
              media_url: 'https://test.cdninstagram.com/video.mp4',
            })),
          })
        }
        if (url.pathname === '/v22.0/123/messenger_profile' && req.method === 'POST') {
          const body = await req.json()
          return Response.json({ success: !!body.ice_breakers[0].call_to_actions[0].payload })
        }
        if (url.pathname.endsWith('/replies')) {
          publicCalls.push({ path: url.pathname, body: await req.json() })
          return url.pathname.includes('799')
            ? Response.json({ error: { code: 10, message: 'Denied' } }, { status: 403 })
            : Response.json({ id: '124' })
        }
        if (url.searchParams.get('fields') === 'is_user_follow_business') {
          return Response.json({ is_user_follow_business: following.get(url.pathname.split('/').pop()) })
        }
        if (url.pathname === '/v22.0/123/messages' && req.method === 'POST') {
          const data = await req.json()
          calls.push(data)
          if (data.recipient.comment_id === '99888' && !external.throttled) {
            external.throttled = true
            return Response.json({ error: { code: 4, message: 'Rate limited' } }, { status: 429 })
          }
          if (data.recipient.comment_id === '77999')
            return Response.json({ error: { code: 4, message: 'Rate limited' } }, { status: 429, headers: { 'Retry-After': '90' } })
          if (data.recipient.comment_id === '99889')
            return Response.json({ error: { code: 2, message: 'Uncertain' } }, { status: 503 })
          if (['99', '699'].includes(data.recipient.comment_id))
            return Response.json({ error: { message: 'Forbidden', code: 10 } }, { status: 403 })
          return Response.json({ message_id: 'mid.' + calls.length })
        }
        return new Response(null, { status: 404 })
      },
    }),
  )
}

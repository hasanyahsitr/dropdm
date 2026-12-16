import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare'
import { randomUUID } from 'node:crypto'
import { readdirSync } from 'node:fs'

export const password = randomUUID()
export const calls = []
export const mockToken = 'IGA' + randomUUID()
export const facebookToken = 'EAA' + randomUUID()
export const otherToken = 'other-' + randomUUID()
export function start() {
  return new Miniflare(
    convertV4MiniflareOptions({
      modules: [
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
        if (url.pathname + url.search === profile && req.method === 'GET')
          return Response.json(
            instagram
              ? { id: '123', username: 'demo', account_type: 'BUSINESS' }
              : { id: '123', username: 'demo' },
          )
        if (
          url.pathname === '/v22.0/123/subscribed_apps' &&
          req.method === 'POST' &&
          url.searchParams.get('subscribed_fields') === 'comments,messages'
        )
          return Response.json({ success: true })
        if (url.pathname === '/v22.0/123/messages' && req.method === 'POST') {
          const data = await req.json()
          calls.push(data)
          if (['99', '699'].includes(data.recipient.comment_id))
            return Response.json({ error: { message: 'Forbidden', code: 10 } }, { status: 403 })
          return Response.json({ message_id: 'mid.' + calls.length })
        }
        return new Response(null, { status: 404 })
      },
    }),
  )
}

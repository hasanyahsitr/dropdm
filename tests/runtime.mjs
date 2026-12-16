import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare'
import { randomUUID } from 'node:crypto'
import { readdirSync } from 'node:fs'

export const password = randomUUID()
export const calls = []
export const mockToken = 'test-ig-token'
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
        if (
          url.host !== 'graph.instagram.com' ||
          req.headers.get('Authorization') !== 'Bearer ' + mockToken
        )
          return new Response(null, { status: 401 })
        if (url.pathname === '/v25.0/me' && req.method === 'GET')
          return Response.json({ user_id: '123', username: 'demo', account_type: 'BUSINESS' })
        if (
          url.pathname === '/v25.0/123/subscribed_apps' &&
          req.method === 'POST' &&
          url.searchParams.get('subscribed_fields') === 'comments,messages'
        )
          return Response.json({ success: true })
        if (url.pathname === '/v25.0/123/messages' && req.method === 'POST') {
          const data = await req.json()
          calls.push(data)
          if (data.recipient.comment_id === '99')
            return Response.json({ error: { message: 'Forbidden', code: 10 } }, { status: 403 })
          return Response.json({ message_id: 'mid.' + calls.length })
        }
        return new Response(null, { status: 404 })
      },
    }),
  )
}

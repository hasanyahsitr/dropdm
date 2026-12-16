import { Hono } from 'hono'
import { type App, random, get, set, digest, equal } from './storage'

// Single-owner OAuth bridge. Only the ChatGPT callback is allowed.
// A key rotation/revocation invalidates both pending codes and grants.
const redirect = 'https://chatgpt.com/connector_platform_oauth_redirect'
const scope = 'opendm'
const client = (origin: string) => digest(origin + ':' + redirect)
const resource = (origin: string) => origin + '/mcp'
const routes = new Hono<App>()

for (const path of [
  '/.well-known/oauth-protected-resource',
  '/.well-known/oauth-protected-resource/mcp',
]) {
  routes.get(path, (c) => {
    const origin = new URL(c.req.url).origin
    return c.json({
      resource: resource(origin),
      authorization_servers: [origin],
      scopes_supported: [scope],
      bearer_methods_supported: ['header'],
    })
  })
}
routes.get('/.well-known/oauth-authorization-server', (c) => {
  const origin = new URL(c.req.url).origin
  return c.json({
    issuer: origin,
    authorization_endpoint: origin + '/oauth/authorize',
    token_endpoint: origin + '/oauth/token',
    registration_endpoint: origin + '/oauth/register',
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [scope],
    code_challenge_methods_supported: ['S256'],
    authorization_response_iss_parameter_supported: true,
  })
})
routes.post('/oauth/register', async (c) => {
  const data = await c.req.json<{ redirect_uris?: string[] }>().catch(() => null)
  if (data?.redirect_uris?.length !== 1 || data.redirect_uris[0] !== redirect)
    return c.json({ error: 'invalid_redirect_uri' }, 400)
  return c.json(
    {
      client_id: await client(new URL(c.req.url).origin),
      redirect_uris: [redirect],
      token_endpoint_auth_method: 'none',
      scope,
      grant_types: ['authorization_code'],
      response_types: ['code'],
    },
    201,
  )
})

// Mount after the admin session guard.
export async function authorize(db: D1Database, origin: string, query: Record<string, unknown>) {
  const keyHash = await get(db, 'mcp_hash')
  if (
    !keyHash ||
    query.client_id !== (await client(origin)) ||
    query.response_type !== 'code' ||
    query.redirect_uri !== redirect ||
    query.resource !== resource(origin) ||
    (query.scope && query.scope !== scope) ||
    query.code_challenge_method !== 'S256' ||
    typeof query.code_challenge !== 'string' ||
    !/^[\w-]{43}$/.test(query.code_challenge) ||
    typeof query.state !== 'string' ||
    !query.state
  )
    return null
  const url = new URL(redirect)
  url.searchParams.set('state', query.state)
  url.searchParams.set('iss', origin)
  const code = random() + random()
  await set(
    db,
    'oauth_code',
    JSON.stringify({
      code: await digest(code),
      challenge: query.code_challenge,
      expires: Date.now() + 120000,
      origin,
      keyHash,
    }),
  )
  url.searchParams.set('code', code)
  return url.href
}

routes.post('/oauth/token', async (c) => {
  const form = new URLSearchParams(await c.req.text())
  const origin = new URL(c.req.url).origin
  const db = c.env.DB
  const verifier = form.get('code_verifier') || ''
  const invalid = () => c.json({ error: 'invalid_grant' }, 400)
  if (
    form.get('grant_type') !== 'authorization_code' ||
    form.get('client_id') !== (await client(origin)) ||
    form.get('redirect_uri') !== redirect ||
    form.get('resource') !== resource(origin) ||
    !/^[\w.~\-]{43,128}$/.test(verifier)
  )
    return invalid()
  const challenge = btoa(
    String.fromCharCode(
      ...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))),
    ),
  )
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
  const saved = await get(db, 'oauth_code')
  if (!saved) return invalid()
  const grant = JSON.parse(saved)
  if (
    grant.expires < Date.now() ||
    grant.origin !== origin ||
    grant.keyHash !== (await get(db, 'mcp_hash')) ||
    !equal(grant.code, await digest(form.get('code') || '')) ||
    !equal(grant.challenge, challenge)
  )
    return invalid()
  const used = await db
    .prepare("DELETE FROM settings WHERE key='oauth_code' AND value=?")
    .bind(saved)
    .run()
  if (!used.meta.changes) return invalid()
  const token = 'chatgpt_' + random() + random()
  const expires = 86400
  await set(
    db,
    'oauth_access',
    JSON.stringify({
      hash: await digest(token),
      keyHash: grant.keyHash,
      origin,
      expires: Date.now() + expires * 1000,
    }),
  )
  return c.json({ access_token: token, token_type: 'Bearer', expires_in: expires, scope })
})

export async function validToken(db: D1Database, origin: string, key: string) {
  const hash = await get(db, 'mcp_hash')
  if (!hash) return false
  const provided = await digest(key)
  if (equal(hash, provided)) return true
  if (!key.startsWith('chatgpt_')) return false
  const saved = await get(db, 'oauth_access')
  if (!saved) return false
  const grant = JSON.parse(saved)
  return (
    grant.origin === origin &&
    grant.keyHash === hash &&
    grant.expires > Date.now() &&
    equal(grant.hash, provided)
  )
}
export default routes

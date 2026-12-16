import { Hono, type Context } from 'hono'
import { getSignedCookie, setSignedCookie, deleteCookie } from 'hono/cookie'
import { type App, init, get, set, random, digest, equal, saveAccount, readAccount } from './storage'
import { activity, field, Invalid, list, logs, numeric, save, stats, toggle } from './automations'
import { testConnection, webhook } from './meta'
import { recentWebhooks } from './webhook-log'
import { mcp } from './mcp'
import oauth, { authorize } from './oauth'
import page from './ui/index.html'
import styles from './ui/style.css'
import client from './ui/app.client'

const app = new Hono<App>()
type Ctx = Context<App>
const hook = (c: Ctx) => new URL(c.req.url).origin + '/webhook'
const cookie = 'odm_session'
const sessionKey = (c: Ctx) => 'opendm:session:' + c.env.ADMIN_PASSWORD
async function loggedIn(c: Ctx) {
  const expiry = await getSignedCookie(c, sessionKey(c), cookie)
  return !!expiry && Number(expiry) > Date.now()
}
async function input(c: Ctx) {
  const data = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Invalid()
  return data
}

app.onError((e, c) =>
  e instanceof Invalid ? c.json({ error: 'invalid' }, 400) : c.json({ error: 'server' }, 500),
)
app.use('*', async (c, next) => {
  c.header('Cache-Control', 'no-store')
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('Referrer-Policy', 'no-referrer')
  c.header(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-eval' https://cdn.jsdelivr.net https://cdn.tailwindcss.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  )
  if (!c.env.ADMIN_PASSWORD || c.env.ADMIN_PASSWORD.length < 16)
    return c.text('Cloudflare → Settings → Secrets → ADMIN_PASSWORD (min. 16)', 503)
  if (
    c.req.path !== '/webhook' &&
    c.req.header('Origin') &&
    c.req.header('Origin') !== new URL(c.req.url).origin
  )
    return c.body(null, 403)
  if (
    c.req.path.startsWith('/api/') &&
    c.req.method !== 'GET' &&
    !c.req.header('Content-Type')?.startsWith('application/json')
  )
    return c.body(null, 415)
  await init(c.env.DB)
  await next()
})
app.get('/style.css', (c) => c.body(styles, 200, { 'Content-Type': 'text/css; charset=utf-8' }))
app.get('/app.js', (c) => c.body(client, 200, { 'Content-Type': 'text/javascript; charset=utf-8' }))
app.get('/', async (c) =>
  (await loggedIn(c)) && !(await get(c.env.DB, 'tested')) ? c.redirect('/setup') : c.html(page),
)
app.get('/setup', (c) => c.html(page))
app.get('/oauth/authorize', (c) => c.html(page))
app.route('/', oauth)
app.post('/api/login', async (c) => {
  const db = c.env.DB
  const source = await digest(c.req.header('CF-Connecting-IP') || 'local')
  await db.prepare('DELETE FROM login_limits WHERE expires<=unixepoch()').run()
  const count = await db
    .prepare(
      `INSERT INTO login_limits VALUES(?,1,unixepoch()+600)
    ON CONFLICT(source) DO UPDATE SET attempts=attempts+1 RETURNING attempts`,
    )
    .bind(source)
    .first<number>('attempts')
  if (!count || count > 10) return c.json({ error: 'limit' }, 429)
  const { password } = await input(c)
  if (typeof password !== 'string' || !equal(await digest(password), await digest(c.env.ADMIN_PASSWORD)))
    return c.json({ error: 'password' }, 401)
  await db.prepare('DELETE FROM login_limits WHERE source=?').bind(source).run()
  await setSignedCookie(c, cookie, String(Date.now() + 43200000), sessionKey(c), {
    httpOnly: true,
    secure: c.req.url.startsWith('https:'),
    sameSite: 'Strict',
    path: '/',
    maxAge: 43200,
  })
  return c.json({ ok: true })
})
app.use('/api/*', async (c, next) => {
  if (!(await loggedIn(c))) return c.json({ error: 'session' }, 401)
  await next()
})
app.post('/api/authorize', async (c) => {
  const url = await authorize(c.env.DB, new URL(c.req.url).origin, await input(c))
  return url ? c.json({ url }) : c.json({ error: 'invalid' }, 400)
})
app.post('/api/logout', (c) => {
  deleteCookie(c, cookie, { path: '/' })
  return c.json({ ok: true })
})
app.get('/api/state', async (c) => {
  const db = c.env.DB
  const account = await readAccount(c.env)
  return c.json({
    account: account?.account,
    verify: await get(db, 'verify_token'),
    webhook: hook(c),
    tested: account && (await get(db, 'tested')),
    hasKey: !!(await get(db, 'mcp_hash')),
  })
})
app.post('/api/account', async (c) => {
  const body = await input(c)
  const account = field(body.account, 40)
  if (!/^\d+$/.test(account)) throw new Invalid()
  await saveAccount(c.env, { account, token: field(body.token, 4096), secret: field(body.secret, 512) })
  return c.json({ ok: true })
})
app.patch('/api/account', async (c) => {
  const body = await input(c)
  const current = await readAccount(c.env)
  if (!current || body.account !== current.account || 'token' in body) throw new Invalid()
  await saveAccount(c.env, { ...current, secret: field(body.secret, 512) })
  return c.json({ ok: true })
})
app.post('/api/test', async (c) => {
  const account = await readAccount(c.env)
  if (!account) throw new Invalid()
  return c.json(await testConnection(c.env, account, hook(c)))
})
app.get('/api/dashboard', async (c) => {
  const db = c.env.DB
  const [rules, totals, recent, days, webhooks] = await Promise.all([
    list(db),
    stats(db),
    logs(db),
    activity(db),
    recentWebhooks(db),
  ])
  return c.json({
    rules,
    stats: totals,
    logs: recent,
    webhooks,
    days,
    today: new Date().toISOString().slice(0, 10),
  })
})
app.post('/api/automations', async (c) => c.json(await save(c.env.DB, await input(c)), 201))
app.put('/api/automations/:id', async (c) => {
  const row = await save(c.env.DB, await input(c), Number(c.req.param('id')))
  return row ? c.json(row) : c.body(null, 404)
})
app.patch('/api/automations/:id', async (c) => {
  const row = await toggle(c.env.DB, Number(c.req.param('id')), (await input(c)).active)
  return row ? c.json(row) : c.body(null, 404)
})
app.delete('/api/automations/:id', async (c) => {
  const res = await c.env.DB.prepare('DELETE FROM automations WHERE id=?')
    .bind(numeric(Number(c.req.param('id'))))
    .run()
  return c.json({ ok: !!res.meta.changes })
})
app.post('/api/key', async (c) => {
  const key = 'odm_' + random() + random()
  await set(c.env.DB, 'mcp_hash', await digest(key))
  return c.json({ key })
})
app.delete('/api/key', async (c) => {
  await c.env.DB.prepare("DELETE FROM settings WHERE key='mcp_hash'").run()
  return c.json({ ok: true })
})
app.get('/webhook', async (c) => {
  const q = c.req.query()
  const token = await get(c.env.DB, 'verify_token')
  if (
    q['hub.mode'] !== 'subscribe' ||
    !q['hub.challenge'] ||
    !token ||
    !/^[a-f0-9]{32}$/.test(q['hub.verify_token'] || '') ||
    !equal(token, q['hub.verify_token'] || '')
  )
    return c.body(null, 403)
  await set(c.env.DB, 'verified', hook(c))
  return c.text(q['hub.challenge'])
})
app.post('/webhook', webhook)
app.all('/mcp', mcp)
export default app

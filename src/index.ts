import { Hono, type Context } from 'hono'
import { getSignedCookie, setSignedCookie, deleteCookie } from 'hono/cookie'
import { type App, init, get, set, random, digest, equal, saveAccount, readAccount } from './storage'
import { activity, field, Invalid, list, logs, numeric, save, stats, toggle } from './automations'
import { testConnection, graph, media, describe } from './graph'
import { contacts, editContact, manual, thread, sheets, insights } from './contacts'
import { configure, dispatcher, masked, readConfig, testService } from './integrations'
import { runJobs } from './flows'
import { listModels } from './models'
import { meter } from './usage'
import { health, monitor, restore, recover, checkVersion, periods, cleanup, forget } from './system'
import type { Env } from './storage'
import { webhook, bindNext } from './meta'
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
const sessionKey = (c: Ctx) => 'dropdm:session:' + c.env.ADMIN_PASSWORD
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
    "default-src 'self'; script-src 'self' 'unsafe-eval' https://cdn.jsdelivr.net https://cdn.tailwindcss.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.cdninstagram.com https://*.fbcdn.net; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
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
  const verified = await get(db, 'verified')
  return c.json({
    account: account?.account,
    verify: await get(db, 'verify_token'),
    webhook: hook(c),
    previousWebhook: !!account && !!verified && verified !== hook(c),
    tested: account && (await get(db, 'tested')),
    hasKey: !!(await get(db, 'mcp_hash')),
  })
})
app.post('/api/account', async (c) => {
  const body = await input(c)
  const account = field(body.account, 40)
  if (!/^\d+$/.test(account)) throw new Invalid()
  if ((await get(c.env.DB, 'account')) && !(await readAccount(c.env))) throw new Invalid()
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
app.get('/api/media', async (c) => {
  const auth = await readAccount(c.env)
  if (!auth) throw new Invalid()
  try {
    return c.json({ posts: await media(auth) })
  } catch (e) {
    return c.json({ error: describe(e) }, 502)
  }
})
app.get('/api/services', async (c) => c.json(masked(await readConfig(c.env))))
app.post('/api/services/models', async (c) => {
  const result = await listModels(c.env, await input(c))
  return c.json(result, result.error ? 502 : 200)
})
app.get('/api/system', async (c) => c.json(await health(c.env, hook(c))))
app.post('/api/system/check', async (c) => c.json(await monitor(c.env)))
app.get('/api/system/version', async (c) => c.json(await checkVersion()))
app.post('/api/system/recover', async (c) => {
  await recover(c.env, (await input(c)).previous)
  return c.json({ ok: true })
})
app.post('/api/system/restore', async (c) => c.json(await restore(c.env.DB, await input(c))))
app.put('/api/system/retention', async (c) => {
  const { days, confirm } = await input(c)
  if (typeof days !== 'number' || !periods.includes(days) || (days && confirm !== true))
    throw new Invalid()
  await set(c.env.DB, 'retention', String(days))
  return c.json({ ok: true })
})
app.delete('/api/contacts/:user', async (c) => {
  const user = c.req.param('user')
  if ((await input(c)).confirm !== user) throw new Invalid()
  await forget(c.env.DB, user)
  return c.json({ ok: true })
})
app.put('/api/services', async (c) => c.json(await configure(c.env, await input(c))))
app.post('/api/services/test', async (c) => {
  const { kind } = await input(c)
  try {
    await testService(c.env, kind)
    return c.json({ ok: true })
  } catch (e) {
    if (e instanceof Invalid) throw e
    return c.json({ error: 'delivery' }, 502)
  }
})
app.post('/api/integrations', async (c) => {
  const auth = await readAccount(c.env)
  if (!auth) throw new Invalid()
  const { action } = await input(c)
  try {
    if (action === 'fields') {
      const fields = 'comments,messages,live_comments,messaging_postbacks,messaging_referral'
      const res = await graph(auth, auth.account + '/subscribed_apps?subscribed_fields=' + fields, {})
      if (!res.success) return c.json({ error: 'Meta' }, 502)
      await set(c.env.DB, 'subscriptions', fields)
    } else if (action === 'starters') {
      const starters = (await list(c.env.DB, true)).filter((r) => r.options.trigger === 'starter')
      if (!starters.length || starters.length > 4) throw new Invalid()
      const call_to_actions = starters.map((r) => ({ question: r.keywords, payload: 'starter_' + r.id }))
      const res = await graph(auth, auth.account + '/messenger_profile', {
        platform: 'instagram',
        ice_breakers: [{ call_to_actions }],
      })
      if (!res.success && res.result !== 'success') return c.json({ error: 'Meta' }, 502)
    } else throw new Invalid()
    return c.json({ ok: true })
  } catch (e) {
    if (e instanceof Invalid) throw e
    return c.json({ error: describe(e) }, 502)
  }
})
app.get('/api/contacts', async (c) => {
  const offset = Number(c.req.query('offset') || 0)
  if (!Number.isSafeInteger(offset) || offset < 0) throw new Invalid()
  return c.json(await contacts(c.env.DB, offset))
})
app.get('/api/contacts/:user', async (c) => c.json(await thread(c.env.DB, c.req.param('user'))))
app.patch('/api/contacts/:user', async (c) => {
  const user = c.req.param('user')
  const before = await c.env.DB.prepare('SELECT username,tags FROM contacts WHERE user_id=?')
    .bind(user)
    .first<{ username: string; tags: string }>()
  const data = await input(c)
  await editContact(c.env.DB, user, data)
  if (
    before &&
    typeof data.tags === 'string' &&
    !(await c.env.DB.prepare('SELECT 1 FROM opt_outs WHERE user_id=?').bind(user).first())
  ) {
    const previous = before.tags.split(',').map((t) => t.trim())
    const services = dispatcher(c.env, c.executionCtx)
    for (const tag of new Set(
      data.tags
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ))
      if (!previous.includes(tag))
        services.emit('tag.added', {
          user_id: user,
          username: before.username,
          automation_id: null,
          automation_name: 'DropDM',
          message: tag,
          tag,
        })
  }
  return c.json({ ok: true })
})
app.post('/api/contacts/:user', async (c) => {
  await manual(c.env, c.req.param('user'), await input(c))
  return c.json({ ok: true })
})
app.post('/api/sheets', async (c) => c.json(await sheets(c.env.DB, await input(c))))
app.get('/r/:key', async (c) => {
  const key = c.req.param('key')
  if (!/^[a-f0-9]{32}$/.test(key)) return c.notFound()
  const bot = /bot|crawler|spider|preview|facebookexternalhit|facebookcatalog|meta-external|slurp/i.test(
    c.req.header('user-agent') || '',
  )
  const query =
    c.req.method === 'GET' && !bot && !c.req.header('Purpose') && !c.req.header('Sec-Purpose')
      ? 'UPDATE journeys SET visited=coalesce(visited,unixepoch()) WHERE link_key=? RETURNING destination'
      : 'SELECT destination FROM journeys WHERE link_key=?'
  const url = await c.env.DB.prepare(query).bind(key).first<string>('destination')
  return url?.startsWith('https://') ? c.redirect(url) : c.notFound()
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
    insights: await insights(db),
    extensions: !!(await get(db, 'subscriptions')),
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
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const { measured, flush } = meter(env, true)
    const pending: Promise<unknown>[] = []
    try {
      return await app.fetch(request, measured, {
        waitUntil: (p: Promise<unknown>) => pending.push(p),
        passThroughOnException: () => ctx.passThroughOnException(),
      } as unknown as ExecutionContext)
    } finally {
      ctx.waitUntil(
        (async () => {
          // Processing a webhook may itself schedule notification deliveries.
          for (const job of pending) await job.catch(() => console.warn('Background job failed'))
          await flush()
        })(),
      )
    }
  },
  async scheduled(_event: ScheduledController, env: Env) {
    if (!env.ADMIN_PASSWORD) return
    const { measured, flush } = meter(env, false)
    try {
      await tick(measured, new Date(_event.scheduledTime).getUTCMinutes())
    } finally {
      await flush()
    }
  },
}
async function tick(env: Env, minute: number) {
  await init(env.DB)
  if (minute === 0) await monitor(env).catch(() => console.warn('Health check failed'))
  if (minute % 5 === 1 && Number(await get(env.DB, 'retention'))) {
    await cleanup(env.DB)
    return
  }
  const url = await get(env.DB, 'verified')
  if (!url) return
  const origin = new URL(url).origin
  await runJobs(env, origin)
  const db = env.DB
  if (
    minute % 5 === 0 &&
    (await db
      .prepare("SELECT 1 FROM automations WHERE active=1 AND json_extract(options,'$.next')>0 LIMIT 1")
      .first())
  ) {
    const auth = await readAccount(env)
    if (auth) await bindNext({ db, auth, origin }, await list(db, true))
  }
}

import { Hono, type Context } from 'hono'
import { getSignedCookie, setSignedCookie, deleteCookie } from 'hono/cookie'
import { type App, init, get, set, random, digest, equal, saveAccount, readAccount } from './storage'
import { activity, field, Invalid, list, logs, numeric, save, stats, toggle } from './automations'
import { testConnection, graph, media, describe, portrait } from './graph'
import { contacts, editContact, manual, thread, sheets, insights, valid } from './contacts'
import { dispatcher } from './dispatcher'
import { configure, masked, readConfig, testService } from './integrations'
import { runJobs } from './flows'
import { listModels } from './models'
import { reelDraft } from './reels'
import { meter } from './usage'
import { health, monitor, restore, recover, checkVersion, periods, cleanup, forget } from './system'
import type { Env } from './storage'
import { webhook, bindNext, runQueued } from './meta'
import { maintain } from './queue'
import { recentWebhooks } from './webhook-log'
import { mcp } from './mcp'
import oauth, { authorize } from './oauth'
import page from './ui/index.html'
import styles from './ui/style.css'
import client from './ui/app.client'
import reelGuide from './ui/reel-guide.json'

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
    !c.req.header('Content-Type')?.startsWith('application/json') &&
    !(c.req.path === '/api/reels/draft' && c.req.method === 'POST' &&
      c.req.header('X-DropDM-Reel') === '1' && c.req.header('Content-Type')?.startsWith('multipart/form-data;'))
  )
    return c.body(null, 415)
  await init(c.env.DB)
  await next()
})
app.get('/style.css', (c) => c.body(styles, 200, { 'Content-Type': 'text/css; charset=utf-8' }))
const panelScript = 'const reelGuide = ' + JSON.stringify(reelGuide) + '\n' + client
app.get('/app.js', (c) => c.body(panelScript, 200, { 'Content-Type': 'text/javascript; charset=utf-8' }))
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
  const monitor = await get(db, 'monitor')
  const protectedMode = !!(await get(db, 'access_pause'))
  return c.json({
    protected: protectedMode,
    attention: protectedMode || (await get(db, 'test_failed')) === '1' ||
      (!!monitor && JSON.parse(monitor).status !== 'ok'),
    account: account?.account,
    verify: await get(db, 'verify_token'),
    webhook: hook(c),
    previousWebhook: !!account && !!verified && verified !== hook(c),
    tested: account && verified === hook(c) ? await get(db, 'tested') : null,
    hasKey: !!(await get(db, 'mcp_hash')),
  })
})
app.post('/api/account', async (c) => {
  const body = await input(c)
  const account = field(body.account, 40)
  if (!/^\d+$/.test(account)) throw new Invalid()
  const db = c.env.DB
  const current = await readAccount(c.env)
  if (!current && await get(db, 'account')) throw new Invalid()
  // Permit correction of a mistyped ID during onboarding, never mix two accounts' history.
  if (current && current.account !== account && await db.prepare(
    "SELECT 1 WHERE EXISTS(SELECT 1 FROM settings WHERE key='tested') OR EXISTS(SELECT 1 FROM contacts) OR EXISTS(SELECT 1 FROM sent_logs) OR EXISTS(SELECT 1 FROM opt_outs) OR EXISTS(SELECT 1 FROM automations)",
  ).first()) return c.json({ error: 'account_locked' }, 409)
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
app.post('/api/reels/draft', async (c) => {
  if (c.req.header('X-DropDM-Reel') !== '1' || !c.req.header('Content-Type')?.startsWith('multipart/form-data;'))
    return c.json({ error: 'input' }, 415)
  const result = await reelDraft(c.env, c.req.raw)
  return c.json(result, result.error ? 422 : 200)
})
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
app.get('/api/notifications', async (c) => {
  const db = c.env.DB
  // Skip full history scans while a visible panel is idle. Reconcile other tabs periodically.
  const pulse = await db.prepare(`SELECT coalesce((SELECT max(id) FROM inbox),0) || '.' ||
    coalesce((SELECT max(id) FROM sent_logs),0) || '.' ||
    coalesce((SELECT max(id) FROM sent_logs WHERE status='error'),0) || '.' ||
    (unixepoch()/300) AS revision`).first<string>('revision')
  if (pulse && c.req.query('since') === pulse) return c.json({ unchanged: true })
  const unread = await db.prepare(`SELECT i.user_id, c.username, max(i.id) AS latest, count(*) AS unread
    FROM inbox i JOIN contacts c USING(user_id) LEFT JOIN contact_info n USING(user_id)
    WHERE i.direction='in' AND i.id>coalesce(n.read_id,0)
    GROUP BY i.user_id ORDER BY latest DESC LIMIT 20`).all()
  const problems = await db.prepare(`SELECT l.id, l.automation_name, l.created_at, l.status, l.error, l.step, l.username
    FROM sent_logs l LEFT JOIN reviewed_errors r ON l.id=r.log_id
    WHERE (status='error' OR (status='pending' AND l.created_at<=unixepoch()-900))
    AND r.log_id IS NULL ORDER BY l.id DESC LIMIT 30`).all()
  return c.json({ pulse, unread: unread.results, problems: problems.results })
})
app.post('/api/resolve/:id', async (c) => {
  const id = numeric(Number(c.req.param('id')))
  const { action } = await input(c)
  const db = c.env.DB
  if (action === 'dismiss') {
    await db.prepare("INSERT OR IGNORE INTO reviewed_errors SELECT id FROM sent_logs WHERE id=? AND status='error'").bind(id).run()
  } else {
    if (action !== 'sent' && action !== 'error') throw new Invalid()
    const r = await db.prepare(`UPDATE sent_logs SET status=?,error=? WHERE id=?
      AND status='pending' AND created_at<=unixepoch()-900`)
      .bind(action, action === 'sent' ? null : 'Confirmed unsent', id).run()
    if (!r.meta.changes) throw new Invalid()
  }
  return c.json({ ok: true })
})
app.get('/api/snippets', async (c) => {
  const row = await c.env.DB.prepare("SELECT value FROM inbox_settings WHERE key='snippets'").first<string>('value')
  return c.json(row ? JSON.parse(row) : [])
})
app.put('/api/snippets', async (c) => {
  const { items } = await input(c)
  if (!Array.isArray(items) || items.length > 30) throw new Invalid()
  const saved = items.map(item => field(item, 1000))
  await c.env.DB.prepare("INSERT OR REPLACE INTO inbox_settings(key,value) VALUES('snippets',?)").bind(JSON.stringify(saved)).run()
  return c.json(saved)
})
app.post('/api/read/:user', async (c) => {
  const user = c.req.param('user')
  const id = numeric((await input(c)).id)
  if (!valid(user)) throw new Invalid()
  await c.env.DB.prepare(`INSERT INTO contact_info(user_id,read_id)
    SELECT user_id,id FROM inbox WHERE user_id=? AND id=?
    ON CONFLICT(user_id) DO UPDATE SET read_id=max(contact_info.read_id,excluded.read_id)`)
    .bind(user, id).run()
  return c.json({ ok: true })
})
app.get('/api/contacts', async (c) => {
  const offset = Number(c.req.query('offset') || 0)
  if (!Number.isSafeInteger(offset) || offset < 0) throw new Invalid()
  const user = c.req.query('user')
  if (user && !valid(user)) throw new Invalid()
  return c.json(await contacts(c.env.DB, offset, user))
})
app.get('/api/contacts/:user/photo', async (c) => {
  const user = c.req.param('user')
  if (!valid(user)) throw new Invalid()
  const eligible = await c.env.DB.prepare(
    'SELECT 1 FROM contacts WHERE user_id=? AND last_in>0 AND NOT EXISTS (SELECT 1 FROM opt_outs WHERE user_id=?)',
  ).bind(user, user).first()
  const auth = eligible && await readAccount(c.env)
  if (!auth) return c.json({ url: '' })
  return c.json(await portrait(auth, user))
})
app.get('/api/contacts/:user', async (c) => c.json(await thread(c.env.DB, c.req.param('user'))))
app.patch('/api/contacts/:user', async (c) => {
  const user = c.req.param('user')
  const before = await c.env.DB.prepare('SELECT username,tags,fields,paused FROM contacts WHERE user_id=?')
    .bind(user)
    .first<{ username: string; tags: string; fields: string; paused: number }>()
  if (!before) return c.json({ error: 'stale' }, 409)
  const data = await input(c)
  if (data.original && typeof data.original === 'object') {
    const prior = data.original as Record<string, unknown>
    for (const key of ['tags','fields','paused'] as const) {
      const actual = key === 'paused' ? !!before.paused : before[key]
      if (key in data && prior[key] !== actual) return c.json({ error: 'stale' }, 409)
    }
  }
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
  const queued = await maintain(env.DB)
  if (queued.length) {
    const auth = await readAccount(env)
    if (auth) {
      const jobs: Promise<unknown>[] = []
      const services = dispatcher(env, { waitUntil: job => jobs.push(job) })
      for (const id of queued) {
        if ((env.queries?.() || 0) > 17) break
        await runQueued(auth, id, services)
      }
      await Promise.allSettled(jobs)
    }
  }
  if ((env.queries?.() || 0) > 32) return
  if (minute === 0) await monitor(env).catch(() => console.warn('Health check failed'))
  if (minute % 5 === 1 && Number(await get(env.DB, 'retention'))) {
    await cleanup(env.DB)
    return
  }
  const url = await get(env.DB, 'verified')
  if (!url || await get(env.DB, 'access_pause') || Number(await get(env.DB, 'queue_until')) * 1000 > Date.now()) return
  const origin = new URL(url).origin
  await runJobs(env, origin)
  const db = env.DB
  if (
    minute % 5 === 0 && (env.queries?.() || 0) < 38 &&
    (await db
      .prepare("SELECT 1 FROM automations WHERE active=1 AND json_extract(options,'$.next')>0 LIMIT 1")
      .first())
  ) {
    const auth = await readAccount(env)
    if (auth) await bindNext({ db, auth, origin }, await list(db, true))
  }
}

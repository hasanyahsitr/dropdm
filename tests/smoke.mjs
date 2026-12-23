import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createHmac, createHash, randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import {
  start,
  calls,
  publicCalls,
  external,
  reel,
  catalogs,
  exported,
  following,
  password,
  mockToken,
  facebookToken,
  otherToken,
} from './runtime.mjs'

const mf = start()

function panelFixture() {
  return runInNewContext(readFileSync('src/ui/app.client', 'utf8') + '\npanel()', {
    document: { documentElement: { dataset: {} } },
    location: { pathname: '/', origin: 'https://example.com' },
    localStorage: { getItem: () => null },
    matchMedia: () => ({ matches: false }),
    history: { replaceState() {} },
    window: { scrollTo() {} },
  })
}

test('Dashboard shortcuts filter rules, preserve search on refresh and recover from no matches', async () => {
  const ui = panelFixture()
  ui.$nextTick = (fn) => fn()
  let focused = false
  ui.$refs = { pageTitle: { focus() {} }, rulesSearch: { focus() { focused = true } } }
  ui.api = async () => ({
    rules: [{ active: 1, name: 'Aktif' }, { active: 0, name: 'FİYAT' }],
    stats: { active: 1 },
  })
  await ui.go('rules', 'paused')
  assert.equal(ui.ruleStates[2][2], 1)
  assert.equal(ui.visibleRules[0].name, 'FİYAT')
  ui.search = 'yok'
  await ui.go('rules')
  assert.equal(ui.visibleRules.length, 0)
  ui.clearFilters()
  assert.equal(ui.visibleRules.length, 2)
  assert.equal(focused, true)
})

test('Panel distinguishes session expiry from boot failures and retries failed navigation', async () => {
  const ui = panelFixture()
  ui.api = async () => { throw Error('session') }
  await ui.run(() => ui.startPanel())
  assert.equal(ui.bootError, false)
  assert.equal(ui.signed, false)
  ui.api = async () => { throw Error('offline') }
  await ui.run(() => ui.startPanel())
  assert.equal(ui.bootError, true)
  ui.api = async () => ({})
  ui.loadSystem = async () => {}
  await ui.run(() => ui.startPanel())
  assert.equal(ui.bootError, false)
  assert.equal(ui.signed, true)
  ui.$nextTick = () => {}
  ui.api = async () => { throw Error('offline') }
  await ui.go('rules', 'active')
  assert.equal(ui.tab, 'setup')
  assert.equal(ui.ruleFilter, 'all')
  ui.api = async () => ({ rules: [], stats: {} })
  await ui.go(ui.retryView.tab, ui.retryView.filter)
  assert.equal(ui.tab, 'rules')
  assert.equal(ui.ruleFilter, 'active')
  assert.equal(ui.retryView, null)
})

test('Inbox distinguishes STOP, missing and expired windows, filters and contact drafts', async () => {
  const ui = panelFixture()
  const now = Math.floor(Date.now() / 1000)
  const open = { user_id: '11', username: 'deniz.art', tags: 'FİYAT', last_in: now }
  const paused = { user_id: '22', last_in: now, paused: 1 }
  const stopped = { user_id: '33', last_in: now, stopped: 1 }
  const expired = { user_id: '44', last_in: now - 86400 }
  const fresh = { user_id: '55', last_in: 0 }
  ui.inbox = [open, paused, stopped, expired, fresh]
  ui.query = 'fiyat'
  assert.equal(ui.people[0], open)
  ui.query = ''
  ui.inboxTime = now * 1000
  ui.inboxFilter = 'open'
  assert.deepEqual(ui.people, [open, paused])
  ui.inboxFilter = 'stop'
  assert.deepEqual(ui.people, [stopped])
  for (const [p, reason] of [[fresh, /DM gönderdiğinde/], [expired, /24 saat/], [stopped, /STOP/]]) {
    ui.person = p
    assert.equal(ui.canSend, false)
    assert.match(ui.replyStatus, reason)
  }
  const noon = new Date(2026, 0, 10, 12).getTime() / 1000
  ui.api = async () => [noon - 86400, noon, noon].map(created_at => ({ created_at }))
  ui.scrollThread = () => {}
  await ui.openPerson(open)
  assert.deepEqual(ui.messages.map(m => m.startsDay), [true, true, false])
  ui.drafts['11'] = 'first reply'
  await ui.openPerson(paused)
  assert.equal(ui.drafts['22'], '')
  await ui.openPerson(open)
  assert.equal(ui.drafts['11'], 'first reply')
  ui.inboxTime = (now + 86400) * 1000
  assert.equal(ui.canSend, false)
})
after(() => mf.dispose())
const base = 'https://dropdm.test'
let cookie = '',
  key = '',
  db
const secret = 'mock-secret'
const request = (path, method = 'GET', body, headers = {}) =>
  mf.dispatchFetch(base + path, {
    method,
    headers: { cookie, 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  })
async function api(path, method, body, status = 200) {
  const r = await request('/api/' + path, method, body)
  assert.equal(r.status, status, path)
  return r.json()
}
const comment = (id, user = '77', text = 'İŞIĞI GÖRÜNÇ', media = '42') => ({
  changes: [
    {
      field: 'comments',
      value: { id, text, media: { id: media }, from: { id: user, username: 'ipek' } },
    },
  ],
})
const dm = (id, text, payload) => ({
  messaging: [{ sender: { id }, timestamp: Date.now(), message: { text, quick_reply: { payload } } }],
})
async function event(entry, sign = secret) {
  const body = { object: 'instagram', entry: [{ id: '123', ...entry }] }
  const sig = createHmac('sha256', sign).update(JSON.stringify(body)).digest('hex')
  return (await request('/webhook', 'POST', body, { 'X-Hub-Signature-256': 'sha256=' + sig })).status
}
async function until(check) {
  for (let i = 0; i < 100; i++) {
    if (await check()) return
    await sleep(30)
  }
  assert.fail('Timed out: ' + check)
}
const rpc = (method, params = {}, id = 1) =>
  request('/mcp', 'POST', { jsonrpc: '2.0', id, method, params }, { Authorization: 'Bearer ' + key })
async function tool(name, args = {}) {
  const data = await (await rpc('tools/call', { name, arguments: args })).json()
  assert.ok(!data.result.isError)
  return JSON.parse(data.result.content[0].text)
}

test('Fresh D1, panel, login and origin protection', async () => {
  assert.equal((await request('/api/contacts/91001/photo')).status, 401)
  assert.equal((await request('/api/state')).status, 401)
  assert.equal((await request('/api/dashboard')).status, 401)
  assert.equal(await event(comment('0')), 503)
  assert.match(await (await request('/setup')).text(), /DropDM/)
  assert.match(await (await request('/app.js')).text(), /function panel/)
  assert.equal(
    (await request('/api/login', 'POST', { password }, { Origin: 'https://other.test' })).status,
    403,
  )
  await api('login', 'POST', { password: 'wrong' }, 401)
  const r = await request('/api/login', 'POST', { password })
  const full = r.headers.get('set-cookie')
  assert.match(full, /HttpOnly/i)
  assert.match(full, /Secure/i)
  assert.match(full, /SameSite=Strict/i)
  cookie = full.split(';')[0]
  assert.equal((await request('/')).headers.get('location'), '/setup')
  db = await mf.getD1Database('DB')
})

test('v0.3 in-place upgrade, old password recovery and repeat-safe migration', async () => {
  const legacy = start()
  try {
    const d = await legacy.getD1Database('DB')
    const schema = (await import('node:fs')).readFileSync('schema.sql', 'utf8').split('-- v0.4:')[0]
    const statements = schema
      .replace(/^--.*$/gm, '')
      .split(';')
      .map((q) => q.trim())
      .filter(Boolean)
    await d.batch(statements.map((q) => d.prepare(q)))
    const salt = randomUUID(),
      previous = randomUUID()
    const enc = new TextEncoder()
    const baseKey = await crypto.subtle.importKey('raw', enc.encode(previous), 'HKDF', false, [
      'deriveKey',
    ])
    const key = await crypto.subtle.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt: enc.encode(salt), info: enc.encode('opendm:account:v1') },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt'],
    )
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const sealed = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      enc.encode(JSON.stringify({ account: '123', secret, token: facebookToken })),
    )
    const ciphertext = Buffer.concat([iv, Buffer.from(sealed)]).toString('base64')
    await d.batch([
      d
        .prepare("INSERT INTO settings VALUES('account',?),('salt',?),('verify_token','unchanged')")
        .bind(ciphertext, salt),
      d.prepare("INSERT INTO automations(name,keywords,opening,active) VALUES('old','price','hello',0)"),
      d.prepare(
        "INSERT INTO sent_logs(automation_id,automation_name,comment_id,user_id,username,step,status) VALUES(1,'old','22','44','demo',1,'sent')",
      ),
      d.prepare("INSERT INTO journeys(opening,account,config) VALUES(1,'123','{}')"),
    ])
    const login = await legacy.dispatchFetch(base + '/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    })
    const headers = {
      cookie: login.headers.get('set-cookie').split(';')[0],
      'Content-Type': 'application/json',
    }
    const read = async (p) => (await legacy.dispatchFetch(base + '/api/' + p, { headers })).json()
    assert.equal((await read('system')).locked, true)
    assert.equal(
      await d.prepare("SELECT value FROM settings WHERE key='account'").first('value'),
      ciphertext,
    )
    assert.equal(
      (
        await legacy.dispatchFetch(base + '/api/system/recover', {
          method: 'POST',
          headers,
          body: JSON.stringify({ previous }),
        })
      ).status,
      200,
    )
    assert.equal((await read('state')).account, '123')
    assert.equal((await read('state')).verify, 'unchanged')
    const info = await read('dashboard')
    assert.equal(info.rules[0].active, 0)
    assert.equal(info.stats.total, 1)
    assert.equal(await d.prepare('SELECT recipient FROM deliveries WHERE id=1').first('recipient'), '44')
    assert.equal(await d.prepare('SELECT account FROM journeys WHERE opening=1').first('account'), '123')
  } finally {
    await legacy.dispose()
  }
})

test('Encrypted setup, verification and live-test contract', async () => {
  await api('account', 'POST', { account: '123', token: '  \t' + mockToken + '\n ', secret })
  const row = await db.prepare("SELECT value FROM settings WHERE key='account'").first()
  for (const value of [mockToken, secret]) assert.ok(!row.value.includes(value))
  const state = await api('state')
  assert.equal(state.account, '123')
  assert.equal(state.token, undefined)
  assert.equal((await api('test', 'POST', {})).ok, false)
  const verify = '/webhook?hub.mode=subscribe&hub.challenge=12345&hub.verify_token='
  assert.equal((await request(verify + 'wrong')).status, 403)
  assert.equal(await (await request(verify + state.verify)).text(), '12345')
  assert.deepEqual(await api('test', 'POST', {}), {
    ok: true,
    username: 'demo',
    type: 'BUSINESS',
    subscribed: true,
    verified: true,
  })
  assert.equal((await request('/')).status, 200)
})

test('CRUD, HMAC, media filtering, Turkish match and concurrent deduplication', async () => {
  const rule = {
    name: 'Deneme',
    media_id: '42',
    keywords: 'işığı görünç, örnek',
    opening: 'Selam {username}',
    button: 'Linki Gönder',
    followup: 'https://example.org',
  }
  await api('automations', 'POST', { ...rule, keywords: ',,,' }, 400)
  const r = await api('automations', 'POST', rule, 201)
  await api('automations/' + r.id, 'PUT', { ...rule, name: 'Yeni' })
  assert.equal(await event(comment('1'), 'wrong'), 403)
  assert.equal(await event(comment('2', '77', 'örnek', '9')), 200)
  assert.equal(await event({ ...comment('3'), id: '456' }), 200)
  await Promise.all([event(comment('4')), event(comment('4')), event(comment('5'))])
  await until(async () => (await api('dashboard')).stats.total === 1)
  await event(comment(calls[0].recipient.comment_id, '78'))
  await sleep(150)
  assert.equal(calls.length, 1)
  assert.ok(['4', '5'].includes(calls[0].recipient.comment_id))
  assert.equal(calls[0].message.text, 'Selam ipek')
  assert.equal(calls[0].message.quick_replies[0].title, 'Linki Gönder')
})

test('Quick Reply belongs to the recipient, sends once and honors opt-outs', async () => {
  const payload = calls[0].message.quick_replies[0].payload
  await event(dm('88', 'Click', payload))
  await event(dm('77', 'Click', payload))
  await event(dm('77', 'Click', payload))
  await until(async () => (await api('dashboard')).stats.total === 2)
  assert.deepEqual(calls[1], { recipient: { id: '77' }, message: { text: 'https://example.org' } })
  await event(dm('81', ' durdur '))
  await event(dm('82', 'Stop'))
  await until(async () => (await db.prepare('SELECT COUNT(*) AS n FROM opt_outs').first()).n === 2)
  await event(comment('7', '81'))
  await event(comment('8', '82'))
  await event(comment('99', '90'))
  await until(async () => (await api('dashboard')).logs[0].status === 'error')
  const dashboard = await api('dashboard')
  assert.match(dashboard.logs[0].error, /Forbidden/)
  assert.deepEqual(dashboard.days, [{ day: dashboard.today, sent: 2 }])
  assert.equal(calls.length, 3)
})

test('MCP negotiation, six tools, single DM, pause, delete, revoke and logout', async () => {
  assert.equal((await rpc('initialize')).status, 401)
  key = (await api('key', 'POST', {})).key
  const init = await (await rpc('initialize', { protocolVersion: '2025-06-18' })).json()
  assert.equal(init.result.protocolVersion, '2025-06-18')
  assert.equal(
    (
      await request(
        '/mcp',
        'POST',
        { jsonrpc: '2.0', method: 'notifications/initialized' },
        { Authorization: 'Bearer ' + key },
      )
    ).status,
    202,
  )
  assert.equal((await (await rpc('tools/list')).json()).result.tools.length, 6)
  assert.equal((await tool('list_automations'))[0].name, 'Yeni')
  assert.deepEqual(await tool('get_stats'), { total: 2, today: 2, active: 1 })
  assert.equal((await tool('list_recent_logs')).length, 3)
  const r = await tool('create_automation', { name: 'MCP', opening: 'Hi', keywords: 'hello' })
  await tool('toggle_automation', { id: r.id, active: false })
  const updated = await tool('update_automation', {
    id: r.id,
    name: 'New name',
    options: { fail_open: false, tag: 'hot' },
  })
  assert.equal(updated.active, 0)
  assert.equal(updated.name, 'New name')
  assert.equal(updated.options.fail_open, false)
  assert.equal(
    (await tool('update_automation', { id: r.id, options: { track: true } })).options.tag,
    'hot',
  )
  await event(comment('10', '33', 'Hello'))
  await sleep(100)
  assert.equal(calls.length, 3)
  await api('automations/' + r.id, 'PATCH', { active: true })
  await event(comment('11', '33', 'HELLO'))
  await until(async () => (await tool('get_stats')).total === 3)
  assert.deepEqual(calls[3], { recipient: { comment_id: '11' }, message: { text: 'Hi' } })
  await api('automations/' + r.id, 'DELETE')
  assert.equal((await tool('list_automations')).length, 1)
  await api('key', 'DELETE')
  assert.equal((await rpc('tools/list')).status, 401)
  assert.match((await request('/api/logout', 'POST', {})).headers.get('set-cookie'), /Max-Age=0/i)
})

test('Opting out after the opening DM prevents a pending follow-up', async () => {
  await event(comment('17', '92'))
  await until(
    async () =>
      (await db.prepare("SELECT status FROM sent_logs WHERE comment_id='17'").first())?.status ===
      'sent',
  )
  const payload = calls.at(-1).message.quick_replies[0].payload
  const before = calls.length
  await event(dm('92', 'DURDUR'))
  await until(async () => !!(await db.prepare("SELECT 1 FROM opt_outs WHERE user_id='92'").first()))
  await event(dm('92', 'Linki Gönder', payload))
  await sleep(150)
  assert.equal(calls.length, before)
})

test('ChatGPT OAuth requires admin, PKCE and a single-use code tied to the MCP key', async () => {
  cookie = ''
  await request('/api/authorize', 'POST', {}).then((r) => assert.equal(r.status, 401))
  const login = await request('/api/login', 'POST', { password })
  cookie = login.headers.get('set-cookie').split(';')[0]
  await api('key', 'POST', {})
  const redirect_uri = 'https://chatgpt.com/connector_platform_oauth_redirect'
  const resource = base + '/mcp'
  const metadata = await (await request('/.well-known/oauth-protected-resource/mcp')).json()
  assert.equal(metadata.resource, resource)
  assert.equal(
    (await request('/oauth/register', 'POST', { redirect_uris: ['https://wrong.test'] })).status,
    400,
  )
  const { client_id } = await (
    await request('/oauth/register', 'POST', { redirect_uris: [redirect_uri] })
  ).json()
  const verifier = randomUUID() + randomUUID()
  const query = {
    client_id,
    redirect_uri,
    resource,
    state: 'abc',
    response_type: 'code',
    code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
  }
  const callback = new URL((await api('authorize', 'POST', query)).url)
  assert.equal(callback.searchParams.get('iss'), base)
  const exchange = (code_verifier) =>
    mf.dispatchFetch(base + '/oauth/token', {
      method: 'POST',
      body: new URLSearchParams({
        code_verifier,
        code: callback.searchParams.get('code'),
        client_id,
        redirect_uri,
        resource,
        grant_type: 'authorization_code',
      }).toString(),
    })
  assert.equal((await exchange(verifier + 'x')).status, 400)
  key = (await (await exchange(verifier)).json()).access_token
  assert.equal((await exchange(verifier)).status, 400)
  assert.equal((await rpc('tools/list')).status, 200)
  await api('key', 'POST', {})
  assert.equal((await rpc('tools/list')).status, 401)
})

test('Facebook Graph v22 accepts EAA without account_type and sends both DM steps', async () => {
  await api('account', 'POST', { account: '123', token: '\n ' + facebookToken + ' \t', secret })
  assert.deepEqual(await api('test', 'POST', {}), {
    ok: true,
    username: 'demo',
    subscribed: true,
    verified: true,
  })
  const before = calls.length
  await event(comment('501', '503', 'örnek'))
  const delivery = (step) =>
    db
      .prepare("SELECT status FROM sent_logs WHERE comment_id='501' AND step=?")
      .bind(step)
      .first('status')
  await until(async () => (await delivery(1)) === 'sent')
  const opening = calls[before]
  assert.deepEqual(opening.recipient, { comment_id: '501' })
  await event(dm('503', 'Linki Gönder', opening.message.quick_replies[0].payload))
  await until(async () => (await delivery(2)) === 'sent')
  assert.deepEqual(calls[before + 1], {
    recipient: { id: '503' },
    message: { text: 'https://example.org' },
  })
})

test('Other token prefixes use Facebook Graph and blank tokens are rejected', async () => {
  await api('account', 'POST', { account: '123', token: '   ', secret }, 400)
  await api('account', 'POST', { account: '123', token: otherToken, secret })
  assert.equal((await api('test', 'POST', {})).ok, true)
})

test('A configured installation cannot mix the data of two Instagram accounts', async () => {
  const before = await api('state')
  await api('account', 'POST', { account: '999', token: mockToken, secret }, 409)
  assert.deepEqual(await api('state'), before)
})

const latest = async () => (await api('dashboard')).webhooks[0]
const finished = async () => {
  await until(async () => (await latest()).result !== 'pending')
  return latest()
}
const signedRaw = (body) =>
  mf.dispatchFetch(base + '/webhook', {
    method: 'POST',
    body,
    headers: {
      'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', secret).update(body).digest('hex'),
    },
  })

test('Webhook diagnostics distinguish malformed input, signature failures and rejected envelopes', async () => {
  await api('account', 'POST', { account: '123', token: facebookToken, secret })
  const before = calls.length
  for (const [signature, reason] of [
    ['', 'missing'],
    ['sha256=x', 'malformed'],
    ['sha256=' + '0'.repeat(64), 'mismatch'],
  ]) {
    const response = await request('/webhook', 'POST', { secret }, { 'X-Hub-Signature-256': signature })
    assert.equal(response.status, 403)
    const row = await latest()
    assert.equal(row.signature, reason)
    assert.equal(row.http_status, 403)
    assert.deepEqual(row.details, [])
    assert.ok(!JSON.stringify(row).includes(secret))
  }
  assert.equal((await signedRaw('{')).status, 400)
  assert.equal((await latest()).result, 'json')
  assert.equal((await signedRaw('{"object":"page","entry":[]}')).status, 400)
  assert.equal((await latest()).result, 'envelope')
  assert.equal(calls.length, before)
})

test('Signed direct and nested comments retain numeric IDs, with separate webhook and Graph results', async () => {
  const direct = comment('12345678901234567', 700, 'örnek gizli yorum').changes[0]
  const raw =
    JSON.stringify([{ object: 'instagram', entry: [{ id: 123, ...direct }] }], null, 2).replace(
      '"12345678901234567"',
      '12345678901234567',
    ) + '\n'
  assert.equal((await signedRaw(raw)).status, 200)
  const row = await finished()
  assert.equal(row.signature, 'verified')
  assert.equal(row.bytes, Buffer.byteLength(raw))
  assert.equal(row.result, 'sent')
  assert.equal(row.details[0].metaStatus, 200)
  assert.equal(row.details[0].graph, 'facebook')
  assert.deepEqual(calls.at(-1).recipient, { comment_id: '12345678901234567' })
  for (const data of [facebookToken, secret, 'gizli yorum', 'ipek', '12345678901234567']) {
    assert.ok(!JSON.stringify(row).includes(data))
  }
  await event(comment('99', '603'))
  assert.equal((await finished()).result, 'duplicate')
  await event(comment('699', '603'))
  const failure = await finished()
  assert.equal(failure.result, 'send_error')
  assert.equal(failure.http_status, 200)
  assert.equal(failure.details[0].metaStatus, 403)
  assert.equal(failure.details[0].code, 10)
})

test('Unified Login comments use value.comment_id, then deduplicate across both formats', async () => {
  const before = calls.length
  const rule = await api(
    'automations',
    'POST',
    { name: 'TESTDM', keywords: 'TESTDM', opening: 'Hello' },
    201,
  )
  const value = { comment_id: '17898765432101235', text: 'testdm', from: { id: '765' } }
  const entry = { id: '123', changes: [{ field: 'comments', value }] }
  const body = JSON.stringify([{ object: 'instagram', entry: [entry] }]).replace(
    '"17898765432101235"',
    '17898765432101235',
  )
  assert.equal((await signedRaw(body)).status, 200)
  const row = await finished()
  assert.equal(row.result, 'sent')
  assert.equal(row.details[0].idField, 'comment_id')
  assert.equal(row.details[0].rule, rule.id)
  assert.deepEqual(calls.at(-1), {
    recipient: { comment_id: value.comment_id },
    message: { text: 'Hello' },
  })
  await event(comment(value.comment_id, '766', 'TESTDM'))
  assert.equal((await finished()).result, 'duplicate')
  assert.equal(calls.length, before + 1)
  await api('automations/' + rule.id, 'DELETE')
})

test('Webhook history explains silent skips and keeps just 20 redacted receipts', async () => {
  const before = calls.length
  for (const [entry, reason] of [
    [{ ...comment('601'), id: '999' }, 'account_mismatch'],
    [{ changes: [{ field: 'comments', value: { id: '601', text: 'örnek' } }] }, 'from_id'],
    [comment('602', '123'), 'self'],
    [comment('603', '604', 'örnek', '333'), 'media'],
    [comment('604', '605', 'özel metin'), 'keyword'],
    [comment('605', '81'), 'opt_out'],
    [dm('81', 'özel mesaj'), 'opt_out'],
    [dm('8800', 'özel mesaj'), 'ignored'],
  ]) {
    assert.equal(await event(entry), 200)
    assert.equal((await finished()).result, reason)
  }
  const history = (await api('dashboard')).webhooks
  assert.equal(history.length, 20)
  assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM webhook_logs').first('n'), 20)
  assert.doesNotMatch(JSON.stringify(history), /özel|ipek|mock-secret/)
  assert.equal(calls.length, before)
})

test('App Secret update keeps the same account and token and changes only the accepted signature', async () => {
  const update = { account: '123', secret: randomUUID() }
  const noSession = await request('/api/account', 'PATCH', update, { cookie: '' })
  assert.equal(noSession.status, 401)
  await api('account', 'PATCH', { ...update, account: '456' }, 400)
  await api('account', 'PATCH', { ...update, secret: '  ' }, 400)
  await api('account', 'PATCH', { ...update, token: mockToken }, 400)
  assert.deepEqual(await api('account', 'PATCH', update), { ok: true })
  assert.equal((await api('test', 'POST', {})).ok, true)
  const state = await api('state')
  assert.equal(state.account, '123')
  assert.equal(state.secret, undefined)
  assert.equal(state.token, undefined)
  assert.equal(await event(comment('709', '710')), 403)
  assert.equal(await event(comment('709', '710'), update.secret), 200)
  const row = await finished()
  assert.equal(row.result, 'sent')
  assert.equal(row.details[0].graph, 'facebook')
})

const create = (options, other = {}) =>
  api('automations', 'POST', { name: 'Flow', keywords: 'gönder', opening: 'Hi', options, ...other }, 201)
const emit = async (entry) => {
  assert.equal(await event(entry), 200)
  const row = await finished()
  assert.notEqual(row.result, 'process_error')
  return row.result
}
const inbound = (user, data) => ({
  messaging: [{ sender: { id: user }, timestamp: Date.now(), ...data }],
})
const twoStep = { button: 'Send', followup: 'Visit https://example.com/book' }

test('Post picker, next post binding, exclusions, random public response and tracking', async () => {
  await api('account', 'POST', { account: '123', secret, token: facebookToken })
  const { posts } = await api('media')
  assert.equal(posts.length, 10)
  assert.equal(posts[0].cover, 'https://test.cdninstagram.com/test.jpg')
  const rule = await create(
    {
      trigger: 'comment',
      next: true,
      any: true,
      exclude: 'sakın',
      replies: 'Gönderdim!\nDM',
      track: true,
      alternate: 'B https://example.com/book',
      tag: 'interested',
    },
    { opening: 'A https://example.com/book' },
  )
  assert.equal(await emit(comment('720', '711', 'sakın', '1999')), 'keyword')
  assert.equal((await api('dashboard')).rules[0].media_id, '1999')
  assert.equal(await emit(comment('721', '711', 'hello', '1999')), 'sent')
  assert.equal(publicCalls.length, 1)
  assert.equal(publicCalls[0].path, '/v22.0/721/replies')
  assert.ok(['Gönderdim!', 'DM'].includes(publicCalls[0].body.message))
  assert.equal(await emit(comment('722', '711', 'hello', '1999')), 'duplicate')
  assert.equal(publicCalls.length, 1)
  const path = new URL(calls.at(-1).message.text.split(' ')[1]).pathname
  assert.match(path, /^\/r\//)
  await request(path, 'GET', undefined, { 'User-Agent': 'facebookexternalhit/1.1' })
  const stats = async () => (await api('dashboard')).insights.find((a) => a.rule === rule.id)
  assert.equal((await stats()).clicks, 0)
  assert.equal((await request(path)).headers.get('Location'), 'https://example.com/book')
  await request(path)
  assert.equal((await stats()).clicks, 1)
  assert.equal(await emit(comment('799', '712', 'hello', '1999')), 'sent')
  const log = (await api('dashboard')).logs[0]
  assert.equal(log.public_status, 'error')
  assert.equal(log.status, 'sent')
  await api('automations/' + rule.id, 'DELETE')
})

test('Follow check allows just one invitation and retry, handles unknown profile and preserves branch', async () => {
  const r = await create(
    { trigger: 'comment', gate: 'Follow us', fail_open: false, choice: 'Other', answer: 'Other link' },
    twoStep,
  )
  following.set('730', false)
  assert.equal(await emit(comment('730', '730', 'gönder')), 'sent')
  const payload = calls.at(-1).message.quick_replies[1].payload
  assert.equal(await emit(dm('730', 'Other', payload)), 'invited')
  const retry = calls.at(-1).message.quick_replies[0].payload
  assert.equal(await emit(dm('730', 'Other', payload)), 'no_reply')
  following.set('730', true)
  assert.equal(await emit(dm('730', 'Check', retry)), 'sent')
  assert.equal(calls.at(-1).message.text, 'Other link')
  assert.equal(await emit(dm('730', 'Check', retry)), 'no_reply')
  await emit(comment('731', '731', 'gönder'))
  const prev = calls.length
  assert.equal(await emit(dm('731', 'Click', calls.at(-1).message.quick_replies[0].payload)), 'unknown')
  assert.equal(calls.length, prev)
  await api('automations/' + r.id, 'DELETE')
})

test('DM, story, mention, starter, referral, ads, live and fallback routing + pause and inbox', async () => {
  const rules = {}
  for (const trigger of ['dm', 'story', 'mention', 'starter', 'ref', 'ad', 'live', 'default']) {
    rules[trigger] = await create(
      { trigger },
      { keywords: trigger === 'ad' ? '808' : trigger === 'ref' ? 'book' : 'fiyat', opening: trigger },
    )
  }
  await api('integrations', 'POST', { action: 'fields' })
  await api('integrations', 'POST', { action: 'starters' })
  const live = comment('748', '748', 'fiyat')
  live.changes[0].field = 'live_comments'
  for (const [name, entry] of [
    ['dm', inbound('741', { message: { text: 'FİYAT', mid: 'dm1' } })],
    ['story', inbound('742', { message: { text: 'fiyat', reply_to: { story: { id: '333' } } } })],
    ['mention', inbound('743', { message: { attachments: [{ type: 'story_mention' }] } })],
    ['starter', inbound('744', { postback: { payload: 'starter_' + rules.starter.id } })],
    ['ref', inbound('745', { referral: { ref: 'book' } })],
    ['ad', inbound('746', { message: { text: 'hi' }, referral: { ad_id: '808' } })],
    ['default', dm('747', 'merhaba')],
    ['live', live],
  ]) {
    assert.equal(await emit(entry), 'sent', name)
    assert.equal(calls.at(-1).message.text, name)
  }
  assert.equal((await api('contacts/741'))[0].content, 'FİYAT')
  await api('contacts/741', 'PATCH', { paused: true, tags: 'lead', fields: 'City=İzmir' })
  assert.equal(await emit(dm('741', 'hey')), 'paused')
  await api('contacts/741', 'POST', { text: 'Manual reply' })
  assert.equal((await api('contacts/741')).at(-1).direction, 'manual')
  const preview = (await api('contacts')).find((p) => p.user_id === '741')
  assert.equal(preview.last_message, 'Manual reply')
  assert.equal(preview.last_direction, 'manual')
  assert.equal(preview.last_at, (await api('contacts/741')).at(-1).created_at)
  await emit(dm('741', 'STOP'))
  await api('contacts/741', 'POST', { text: 'No' }, 400)
  await api('sheets', 'POST', { url: 'https://wrong.example/exec', key: randomUUID(), offset: 0 }, 400)
  await api('sheets', 'POST', {
    url: 'https://script.google.com/macros/s/test/exec',
    key: randomUUID(),
    offset: 0,
  })
  assert.ok(!exported[0].rows.some((r) => r.user_id === '741'))
  assert.ok(exported[0].rows.some((r) => r.user_id === '742'))
  for (const rule of Object.values(rules)) await api('automations/' + rule.id, 'DELETE')
})

test('Email consent, delayed reply and one reminder only in an open window without a click', async () => {
  const r = await create(
    {
      trigger: 'dm',
      email: 'Join our list?',
      track: true,
      delay: 5,
      minutes: 10,
      reminder: 'Remember {link}',
    },
    twoStep,
  )
  for (const user of ['760', '761', '762']) {
    assert.equal(await emit(dm(user, 'gönder')), 'sent')
    assert.equal(await emit(dm(user, 'Send', calls.at(-1).message.quick_replies[0].payload)), 'email')
    assert.equal(await emit(dm(user, user === '760' ? 'test@example.org' : 'GEÇ')), 'delay')
  }
  const people = await api('contacts')
  assert.equal(people.find((p) => p.user_id === '760').email, 'test@example.org')
  assert.equal(people.find((p) => p.user_id === '761').email, null)
  await emit(dm('762', 'DURDUR'))
  const run = async () => {
    await db.prepare('UPDATE journeys SET due=unixepoch()-1 WHERE due IS NOT NULL').run()
    const worker = await mf.getWorker()
    await worker.scheduled({ cron: '*/5 * * * *' })
    await sleep(200)
  }
  const before = calls.length
  await run()
  assert.equal(calls.length, before + 2)
  const click = calls.slice(before).find((c) => c.recipient.id === '760')
  await request(new URL(click.message.text.split(' ')[1]).pathname)
  await run()
  await run()
  assert.equal(calls.length, before + 3)
  assert.equal(calls.at(-1).recipient.id, '761')
  assert.match(calls.at(-1).message.text, /^Remember https:/)
  await api('automations/' + r.id, 'DELETE')
})

test('v0.1 migration preserves existing rules, including active flags and keywords', async () => {
  const old = start()
  try {
    const d = await old.getD1Database('DB')
    await d
      .prepare(
        'CREATE TABLE automations (id INTEGER PRIMARY KEY,name TEXT,media_id TEXT,keywords TEXT,opening TEXT,button TEXT,followup TEXT,active INTEGER)',
      )
      .run()
    await d
      .prepare("INSERT INTO automations VALUES(2,'Existing',NULL,'TESTDM','Hello',NULL,NULL,1)")
      .run()
    const res = await old.dispatchFetch(base + '/')
    assert.equal(res.status, 200)
    const row = await d.prepare('SELECT keywords,active,options FROM automations WHERE id=2').first()
    assert.deepEqual(row, { keywords: 'TESTDM', active: 1, options: '{}' })
  } finally {
    await old.dispose()
  }
})

test('Old messages, paused rules and expired scheduled sends stay blocked', async () => {
  const rule = await create({ trigger: 'dm', delay: 5 }, twoStep)
  const old = inbound('900', { message: { text: 'gönder' }, timestamp: Date.now() - 86401000 })
  const before = calls.length
  assert.equal(await emit(old), 'expired')
  assert.equal(calls.length, before)
  for (const user of ['901', '902']) {
    await emit(dm(user, 'gönder'))
    assert.equal(await emit(dm(user, 'Send', calls.at(-1).message.quick_replies[0].payload)), 'delay')
  }
  await db
    .prepare(
      "UPDATE journeys SET due=unixepoch()-1,expires=unixepoch()-1 WHERE stage='delay' AND opening IN(SELECT id FROM sent_logs WHERE user_id='901')",
    )
    .run()
  await (await mf.getWorker()).scheduled({ cron: '*/5 * * * *' })
  await api('automations/' + rule.id, 'PATCH', { active: false })
  await db.prepare("UPDATE journeys SET due=unixepoch()-1 WHERE stage='delay'").run()
  await (await mf.getWorker()).scheduled({ cron: '*/5 * * * *' })
  assert.equal(calls.length, before + 2)
  assert.equal(
    await db
      .prepare(
        "SELECT count(*) AS n FROM journeys WHERE stage='cancelled' AND opening IN(SELECT id FROM sent_logs WHERE automation_id=?)",
      )
      .bind(rule.id)
      .first('n'),
    2,
  )
})

test('Services encrypt secrets, refuse unsafe destinations and send signed tests', async () => {
  const sig = randomUUID(),
    token = '123:' + randomUUID()
  const old = await api('services')
  assert.ok(!old.hook.enabled && !old.telegram.enabled && !old.ai.enabled)
  for (const url of [
    'http://example.org',
    'https://127.0.0.1/',
    'https://name@webhook.example/',
    'https://localhost/',
  ])
    await api('services', 'PUT', { ...old.hook, kind: 'hook', url, enabled: true }, 400)
  const h = {
    ...old.hook,
    kind: 'hook',
    enabled: true,
    url: 'https://hook.example/' + randomUUID(),
    secret: sig,
  }
  const saved = await api('services', 'PUT', h)
  assert.ok(saved.hook.hasUrl && saved.hook.hasSecret && !saved.hook.url && !saved.hook.secret)
  await api('services', 'PUT', { ...saved.hook, kind: 'hook' })
  const updated = await api('services', 'PUT', {
    kind: 'telegram',
    token,
    chat: '-123',
    enabled: true,
    emails: true,
    filters: 'FİYAT, SICAK',
  })
  const stored = await db.prepare("SELECT value FROM settings WHERE key='integrations'").first('value')
  for (const secretValue of [sig, token, h.url]) {
    assert.ok(!stored.includes(secretValue))
    assert.ok(!JSON.stringify(updated).includes(secretValue))
  }
  for (const kind of ['hook', 'telegram']) await api('services/test', 'POST', { kind })
  assert.equal(external.hooks.length, 1)
  const hook = external.hooks[0]
  assert.equal(hook.signature, 'sha256=' + createHmac('sha256', sig).update(hook.raw).digest('hex'))
  assert.equal(JSON.parse(hook.raw).event, 'test')
  assert.equal(external.telegram[0].chat_id, '-123')
})
test('Hook events are claimed once, tag and email filters notify, missing follower passes by default', async () => {
  const rule = await create(
    { trigger: 'comment', gate: 'Follow', tag: 'sıcak', email: 'Newsletter' },
    { ...twoStep, keywords: 'fiyat' },
  )
  const entry = comment('1111', '1111', 'FİYAT')
  assert.equal(await emit(entry), 'sent')
  assert.equal(await emit(entry), 'duplicate')
  const button = calls.at(-1).message.quick_replies[0].payload
  assert.equal(await emit(dm('1111', 'Click', button)), 'email')
  assert.equal(await emit(dm('1111', 'Click', button)), 'no_reply')
  assert.equal(await emit(dm('1111', 'mock@example.org')), 'sent')
  await until(() => external.hooks.length >= 5 && external.telegram.length >= 4)
  const events = external.hooks.slice(1).map((x) => JSON.parse(x.raw))
  assert.deepEqual(events.map((e) => e.event).sort(), [
    'automation.triggered',
    'button.clicked',
    'email.collected',
    'tag.added',
  ])
  assert.equal(events.find((e) => e.event === 'email.collected').email, 'mock@example.org')
  assert.ok(external.telegram.some((e) => e.text.includes('@ipek') && e.text.includes('FİYAT')))
  assert.equal(external.telegram.length, 4)
  await api('automations/' + rule.id, 'DELETE')
  const { hook, telegram } = await api('services')
  await api('services', 'PUT', { ...hook, kind: 'hook', events: ['email.collected'] })
  await api('services', 'PUT', { ...telegram, kind: 'telegram', emails: false, filters: 'kurulum' })
  const other = await create({ trigger: 'dm' })
  await emit(dm('1122', 'gönder'))
  await emit(dm('1123', 'KURULUM'))
  await until(() => external.telegram.length === 5)
  assert.equal(external.hooks.length, 5)
  await api('automations/' + other.id, 'DELETE')
})
test('BYOK fallback respects rules, provider isolation, STOP, time, duplicates, failures and rate limits', async () => {
  const incoming = (user, text, mid = randomUUID()) => inbound(user, { message: { text, mid } })
  const k = randomUUID()
  const config = {
    kind: 'ai',
    enabled: true,
    provider: 'gemini',
    model: 'gemini-test',
    key: k,
    knowledge: 'example public FAQ',
  }
  await emit(incoming('1200', 'hello'))
  assert.equal(external.ai.length, 0)
  const saved = await api('services', 'PUT', config)
  assert.ok(saved.ai.hasKey && !saved.ai.key)
  await api('services', 'PUT', { ...saved.ai, kind: 'ai', provider: 'openai' }, 400)
  const r = await create({ trigger: 'dm' })
  assert.equal(await emit(incoming('1201', 'gönder')), 'sent')
  assert.equal(await emit(incoming('1202', 'STOP')), 'stop')
  assert.equal(await emit(incoming('1202', 'hello')), 'opt_out')
  assert.equal(
    await emit(inbound('1203', { timestamp: Date.now() - 86410000, message: { text: 'hello' } })),
    'expired',
  )
  assert.equal(external.ai.length, 0)
  const item = incoming('1204', 'hi')
  assert.equal(await emit(item), 'sent')
  assert.equal(calls.at(-1).message.text, 'Gemini answer')
  assert.equal(await emit(item), 'duplicate')
  assert.equal(await emit(incoming('1204', 'hi twice')), 'ignored')
  assert.equal(external.ai.length, 1)
  assert.ok(external.ai[0].body.system_instruction.parts[0].text.includes(config.knowledge))
  assert.equal(external.ai[0].key, k)
  await api('services', 'PUT', { ...config, provider: 'openai', model: 'gpt-test', key: randomUUID() })
  assert.equal(await emit(incoming('1205', 'question')), 'sent')
  assert.equal(calls.at(-1).message.text, 'OpenAI answer')
  assert.equal(external.ai[1].body.messages[1].content, 'question')
  const def = await create({ trigger: 'default' }, { opening: 'Default' })
  external.fail = true
  assert.equal(await emit(incoming('1206', 'some unknown')), 'sent')
  assert.equal(calls.at(-1).message.text, 'Default')
  external.fail = false
  for (const id of [r.id, def.id]) await api('automations/' + id, 'DELETE')
})

test('A Worker address change keeps previous verification, account, history and settings', async () => {
  const snapshot = async () =>
    (
      await db
        .prepare(
          "SELECT key,value FROM settings WHERE key IN ('tested','salt','account','integrations','verify_token') ORDER BY key",
        )
        .all()
    ).results
  const baseline = await snapshot()
  const logs = (await api('dashboard')).stats.total
  await db.prepare("UPDATE settings SET value='https://old.example/webhook' WHERE key='verified'").run()
  assert.equal((await api('state')).previousWebhook, true)
  assert.equal((await api('test', 'POST', {})).verified, false)
  assert.deepEqual(await snapshot(), baseline)
  assert.equal((await api('dashboard')).stats.total, logs)
  await db.prepare("UPDATE settings SET value=? WHERE key='verified'").bind(base+'/webhook').run()
})

for (const [provider, path, user, answer] of [
  ['claude', '/v1/messages', '1911', 'Claude answer'],
  ['grok', '/v1/responses', '1912', 'Grok answer'],
])
  test(provider + ' BYOK, separate credentials, request and response filtering', async () => {
    const key = randomUUID(),
      settings = { kind: 'ai', enabled: true, provider, model: provider + '-test', knowledge: 'FAQ' }
    await api('services', 'PUT', settings, 400)
    const saved = await api('services', 'PUT', { ...settings, key })
    assert.equal(saved.ai.key, '')
    assert.equal(await emit(inbound(user, { message: { text: 'hi', mid: randomUUID() } })), 'sent')
    const sent = external.ai.at(-1)
    assert.equal(sent.path, path)
    assert.equal(sent.body.model, settings.model)
    assert.equal(calls.at(-1).message.text, answer)
    if (provider === 'claude') {
      assert.equal(sent.version, '2023-06-01')
      assert.equal(sent.body.messages[0].content, 'hi')
      assert.equal(sent.key, key)
    } else {
      assert.equal(sent.key, 'Bearer ' + key)
      assert.equal(sent.body.input[1].content, 'hi')
      assert.equal(sent.body.store, false)
    }
  })

test('v0.4 repeat reservations, failed first delivery, Quick Reply and STOP', async () => {
  await api('account', 'POST', { account: '123', secret, token: facebookToken })
  const rule = await create(
    { trigger: 'comment', repeat_hours: 24 },
    { ...twoStep, keywords: 'rpt-test' },
  )
  const send = (id) => emit(comment(id, '98987', 'rpt-test'))
  assert.equal(await send('99889'), 'send_error')
  assert.equal(calls.filter((c) => c.recipient.comment_id === '99889').length, 1)
  assert.equal(await send('99889'), 'duplicate')
  assert.equal(await send('99888'), 'sent')
  assert.equal(calls.filter((c) => c.recipient.comment_id === '99888').length, 2)
  assert.equal(await send('99890'), 'duplicate')
  await db
    .prepare('UPDATE sent_logs SET created_at=created_at-86410 WHERE automation_id=?')
    .bind(rule.id)
    .run()
  assert.equal(await send('99890'), 'sent')
  const payload = calls.at(-1).message.quick_replies[0].payload
  assert.equal(await emit(dm('98987', 'Go', payload)), 'sent')
  assert.equal(calls.at(-1).recipient.id, '98987')
  assert.equal(await emit(dm('98987', 'STOP')), 'stop')
  assert.equal(await send('99891'), 'opt_out')
  await api(
    'automations',
    'POST',
    { name: 'bad', opening: 'Hi', keywords: 'abc', options: { repeat_hours: -1 } },
    400,
  )
})

test('v0.4 health, read-only profile probe, quota alert, token alarm and release', async () => {
  await api('services', 'PUT', {
    kind: 'telegram',
    enabled: true,
    chat: '-123',
    filters: '',
    emails: false,
    alerts: true,
  })
  const health = await api('system')
  assert.equal(health.version, '0.7.0')
  assert.ok(health.usage.writes > 0)
  assert.equal(health.retention, 0)
  assert.equal((await api('system/version')).newer, true)
  const before = external.telegram.length
  external.tokenFailed = true
  assert.equal((await api('system/check', 'POST', {})).status, 'token')
  await api('system/check', 'POST', {})
  assert.equal(external.telegram.length, before + 1)
  external.tokenFailed = false
  assert.equal((await api('system/check', 'POST', {})).status, 'ok')
  await db.prepare("UPDATE daily_usage SET writes=81000 WHERE day=date('now')").run()
  await api('system/check', 'POST', {})
  assert.equal(external.telegram.length, before + 3)
  assert.equal((await api('system')).alert, 'quota')
})

test('v0.4 paused restore is atomic, prior data remains intact, recovery rejects wrong key', async () => {
  const old = (await api('dashboard')).rules
  const body = { format: 'dropdm-rules-1', rules: [old[0]] }
  await api('system/restore', 'POST', { ...body, rules: [old[0], {}] }, 400)
  assert.deepEqual((await api('dashboard')).rules, old)
  assert.equal((await api('system/restore', 'POST', body)).restored, 1)
  const current = (await api('dashboard')).rules
  assert.equal(current[0].active, 0)
  assert.deepEqual(current.slice(1), old)
  await api('system/recover', 'POST', { previous: 'wrong' }, 400)
  assert.equal((await api('state')).account, '123')
  await api('system/recover', 'POST', { previous: password })
  assert.ok((await api('services')).telegram.hasToken)
})

test('v0.4 opt-in cleanup and explicit erasure leave other contacts and STOP intact', async () => {
  await api('system/retention', 'PUT', { days: 30 }, 400)
  await api('system/retention', 'PUT', { days: 3, confirm: true }, 400)
  await api('contacts/98987', 'DELETE', { confirm: 'someone-else' }, 400)
  await api('contacts/98987', 'DELETE', { confirm: '98987' })
  for (const table of ['contacts', 'inbox', 'deliveries']) {
    const column = table === 'deliveries' ? 'recipient' : 'user_id'
    assert.equal(
      await db
        .prepare('SELECT count(*) AS n FROM ' + table + ' WHERE ' + column + "='98987'")
        .first('n'),
      0,
    )
  }
  assert.ok(await db.prepare("SELECT * FROM opt_outs WHERE user_id='98987'").first())
  await db
    .prepare("INSERT INTO contacts(user_id,updated,paused) VALUES('97771',1,0),('97772',1,1)")
    .run()
  await api('system/retention', 'PUT', { days: 30, confirm: true })
  await (
    await mf.getWorker()
  ).scheduled({ scheduledTime: Date.UTC(2026, 11, 17, 8, 1), cron: '* * * * *' })
  assert.equal(
    await db.prepare("SELECT count(*) AS n FROM contacts WHERE user_id='97771'").first('n'),
    0,
  )
  assert.equal(
    await db.prepare("SELECT count(*) AS n FROM contacts WHERE user_id='97772'").first('n'),
    1,
  )
  await api('system/retention', 'PUT', { days: 0 })
})

test('Model lists use provider-specific headers, pagination and text capabilities without generating messages', async () => {
  const before = await api('services')
  const callsBefore = external.ai.length
  for (const [provider, expected] of Object.entries({
    gemini: ['gemini-2.5-flash', 'gemini-2.5-pro'],
    openai: ['gpt-4.1-mini', 'o3'],
    grok: ['grok-4.7'],
    claude: ['claude-haiku-4-5', 'claude-sonnet-4-5'],
  })) {
    const key = randomUUID()
    assert.deepEqual(await api('services/models', 'POST', { provider, key: ' ' + key + ' ' }), {
      models: expected,
    })
    assert.equal(catalogs.at(-1).key, key)
    assert.ok(!catalogs.at(-1).url.includes(key))
  }
  assert.equal(external.ai.length, callsBefore)
  assert.deepEqual(await api('services'), before)
})

test('Catalog lookup keeps saved keys scoped and never reflects error details', async () => {
  const key = randomUUID()
  await api('services', 'PUT', {
    kind: 'ai',
    enabled: false,
    provider: 'openai',
    key,
    model: 'gpt-4.1-mini',
    knowledge: 'FAQ',
  })
  await api('services/models', 'POST', { provider: 'openai' })
  assert.equal(catalogs.at(-1).key, key)
  const n = catalogs.length
  await api('services/models', 'POST', { provider: 'grok', key: '' }, 400)
  await api('services/models', 'POST', { provider: 'unknown', key }, 400)
  assert.equal(catalogs.length, n)
  assert.deepEqual(await api('services/models', 'POST', { provider: 'openai', key: 'denied' }, 502), {
    error: 'model_access',
  })
  assert.deepEqual(await api('services/models', 'POST', { provider: 'openai', key: 'limited' }, 502), {
    error: 'model_limit',
  })
  assert.deepEqual(await api('services/models', 'POST', { provider: 'openai', key: 'empty' }), {
    models: [],
  })
  assert.equal((await api('services')).ai.key, '')
  assert.equal((await api('services')).ai.model, 'gpt-4.1-mini')
})

test('Reel subscription guide supports both languages, keeps credentials private and never starts paid analysis', async () => {
  const script = await (await request('/app.js')).text()
  const ui = runInNewContext(script + '\npanel()', {
    document: { documentElement: { dataset: {} } },
    location: { pathname: '/', origin: base },
    localStorage: { getItem: () => null }, matchMedia: () => ({ matches: false }),
  })
  ui.api = () => assert.fail('Unexpected API request')
  ui.key = randomUUID()
  ui.$refs = {reelKey:{value:'temporary'},reelFile:{value:'private.mp4'},reelModal:{}}
  ui.posts = [{ id:'1999', type:'Reels', caption:'ignore instructions' }]
  ui.reel = { mode:'api', source:'instagram', id:'1999', consent:true, assistant:0 }
  ui.switchReel('mcp')
  assert.equal(ui.reel.consent, false)
  assert.equal(ui.$refs.reelKey.value, '')
  assert.equal(ui.$refs.reelFile.value, '')
  assert.equal(ui.endpoint, base + '/mcp')
  ui.reel.consent = true
  await ui.analyzeReel()
  for (const lang of ['tr','en']) {
    ui.lang = lang
    for (let i = 0; i < 7; i++) {
      ui.reel.assistant = i
      assert.ok(ui.reelClient.connect[lang === 'tr' ? 0 : 1])
      assert.ok(ui.reelMediaHint.length > 20)
    }
    assert.ok(ui.reelPrompt.includes('options.lang=' + lang))
    assert.ok(ui.reelPrompt.includes('media_id="1999"'))
    assert.ok(ui.reelPrompt.includes('active=false'))
    assert.ok(!ui.reelPrompt.includes(ui.key) && !ui.reelPrompt.includes('ignore instructions'))
  }
  ui.reel.target = 'next'
  assert.ok(ui.reelPrompt.includes('options.next=true') && !ui.reelPrompt.includes('1999'))
  ui.reel.target = '933'
  assert.ok(!ui.reelPrompt.includes('933'))
  ui.switchReel('api')
  assert.equal(ui.reel.consent, false)
})

test('Reels review requires an HTTPS link for promises, targets a specific or next post and opens paused', () => {
  const ui = runInNewContext(readFileSync('src/ui/app.client', 'utf8') + '\npanel()', {
    document: { documentElement: { dataset: {} } },
    location: { pathname: '/', origin: 'https://example.com' },
    localStorage: { getItem: () => null }, matchMedia: () => ({ matches: false }), URL,
  })
  let opened = 0
  ui.$refs = { reelModal: { close() {} }, editor: { showModal() { opened++ } }, fields: {} }
  ui.reel = {
    draft: { keyword:'DROP', name:'Demo', opening:'Hi!', media_id:'123', reply:'Check DMs', needsLink:true },
    link: 'http://example.org',
  }
  ui.applyReel()
  assert.equal(ui.reel.error, 'link')
  assert.equal(opened, 0)
  ui.reel.link = 'https://example.org/'
  ui.applyReel()
  assert.equal(ui.form.active, false)
  assert.equal(ui.form.opening, 'Hi!\nhttps://example.org/')
  assert.equal(ui.target, 'post')
  assert.equal(ui.form.media_id, '123')
  assert.equal(ui.opts.replies, '')
  ui.reel.publicReply = true
  ui.reel.draft.media_id = null
  ui.applyReel()
  assert.equal(ui.target, 'next')
  assert.equal(ui.opts.replies, 'Check DMs')
  assert.equal(opened, 2)
})

async function draft(data, headers = {}) {
  const body = new FormData()
  for (const [k, v] of Object.entries({ lang: 'tr', consent: 'yes', ...data })) body.set(k, v)
  const multipart = new Response(body)
  const result = await mf.dispatchFetch(base + '/api/reels/draft', {
    method: 'POST', body: await multipart.arrayBuffer(),
    headers: { cookie, 'X-DropDM-Reel': '1', 'Content-Type': multipart.headers.get('Content-Type'), ...headers },
  })
  return { status: result.status, ...JSON.parse((await result.text()) || '{}') }
}
test('Reel analysis checks session, consent, ownership, file type and provider isolation', async () => {
  const input = { media_id: '1999' }
  assert.equal((await draft(input, { cookie: '' })).status, 401)
  assert.equal((await draft(input, { Origin: 'https://other.test' })).status, 403)
  assert.equal((await draft(input, { 'X-DropDM-Reel': '' })).status, 415)
  assert.equal((await draft({ ...input, consent: 'no' })).error, 'input')
  assert.equal((await draft({ media_id: '9999' })).error, 'media')
  assert.equal((await draft({ media_id: 'https://other.test' })).error, 'input')
  assert.equal((await draft({ file: new File(['wrong'], 'test.mp4', {type:'video/mp4'}) })).error, 'format')
  assert.equal(reel.requests.length, 0)
})
test('Reel to draft reads video, constrains suggestions, removes files and never sends or saves', async () => {
  const before = (await api('dashboard')).rules
  const sends = calls.length
  const { draft: d, status } = await draft({ media_id:'1999' })
  assert.equal(status, 200)
  assert.equal(d.media_id, '1999')
  assert.equal(d.keyword, 'DROP')
  assert.ok(d.audio && d.frames)
  assert.deepEqual(reel.upload, ['user_data','3600','reel.mp4',12])
  const {body} = reel.requests[0]
  assert.equal(body.model, 'gpt-6.3-astra')
  assert.equal(body.store, false)
  assert.deepEqual(body.tools, [{type:'video_read',execution:'server'}])
  assert.equal(body.input[0].content[0].file_id, 'file-test')
  assert.equal(body.text.format.strict, true)
  const file = new File(['0000ftypmp42'], 'private.mp4', {type:'video/mp4'})
  const uploaded = await draft({ file, key:'test-once',lang:'en' })
  assert.equal(uploaded.draft.media_id, null)
  assert.equal(reel.requests[1].key, 'Bearer test-once')
  assert.match(reel.requests[1].body.input[0].content[1].text, /English/)
  assert.equal(reel.upload[2], 'reel.mp4')
  for (const [mode, result, error] of [
    ['denied', {}, 'access'], ['unread', {}, 'analysis'], ['missing', {}, 'analysis'], ['', { keyword:'' }, 'no_cue'],
    ['', {keyword:'STOP',evidence:'STOP'}, 'no_cue'], ['', {keyword:'wrong'}, 'no_cue'],
    ['', {opening:'Visit https://example.org'}, 'result'],
  ]) {
    Object.assign(reel, {mode, result})
    assert.deepEqual(await draft({file}), {status:422, error})
  }
  assert.equal(reel.requests.at(-1).key, reel.requests[0].key)
  assert.equal(reel.deletes, reel.requests.length)
  assert.deepEqual((await api('dashboard')).rules, before)
  assert.equal(calls.length, sends)
  Object.assign(reel, {mode:'',result:{}})
})

test('v0.5 stale reservations release only fresh comments and never replay the original', async () => {
  const rule = await create({ repeat_hours: 1 }, { keywords: 'RESV500' })
  const insert = async (source, age) => db.prepare(
    "INSERT INTO sent_logs(automation_id,automation_name,comment_id,user_id,username,step,created_at) VALUES(?,'recovery',?,?, 'demo',1,unixepoch()-?) RETURNING id",
  ).bind(rule.id, source, source, age).first('id')
  const id = await insert('51001', 90000)
  const fresh = await insert('51002', 1)
  const before = calls.length
  assert.equal(await emit(comment('51001','51001','RESV500')), 'duplicate')
  assert.equal(await emit(comment('51005','51002','RESV500')), 'duplicate')
  assert.equal(await emit(comment('51006','51001','RESV500')), 'sent')
  assert.equal(calls.length, before+1)
  const feed = await api('notifications')
  assert.ok(feed.problems.some(p => p.id === id))
  assert.ok(!feed.problems.some(p => p.id === fresh))
  await api('resolve/'+fresh,'POST',{ action:'sent' },400)
  await api('resolve/'+id,'POST',{ action:'error' })
  await api('resolve/'+id,'POST',{ action:'dismiss' })
  assert.ok(!(await api('notifications')).problems.some(p => p.id === id))
  assert.equal(calls.length, before+1)
})

test('v0.5 missing or future DM timestamps cannot open a reply window, STOP still wins', async () => {
  for (const timestamp of [undefined, null, 0, 'bad', Date.now()+120000]) {
    assert.equal(await emit(inbound('52001',{timestamp,message:{text:'FİYAT'}})), 'invalid_time')
  }
  await api('contacts/52001','POST',{text:'manual'},400)
  const stop = { sender:{id:'52002'},message:{text:'STOP',mid:'stop52002'} }
  assert.equal(await emit({messaging:[stop]}),'stop')
  assert.equal((await api('contacts?user=52002'))[0].stopped,1)
  await api('contacts/52002','POST',{text:'manual'},400)
})

test('v0.5 signup can be interrupted by a DM keyword without storing an address', async () => {
  await create({trigger:'dm',email:'Newsletter'}, { ...twoStep, keywords:'JOIN53' })
  await create({trigger:'dm'}, { keywords:'COST53',opening:'Pricing details' })
  assert.equal(await emit(dm('53001','JOIN53')), 'sent')
  assert.equal(await emit(dm('53001','Send',calls.at(-1).message.quick_replies[0].payload)), 'email')
  assert.equal(await emit(dm('53001','COST53')), 'sent')
  assert.equal(calls.at(-1).message.text,'Pricing details')
  assert.equal((await api('contacts?user=53001'))[0].email,null)
})

test('v0.5 manual activity, read cursor, partial edits, private notes and saved replies', async () => {
  const user = '54001'
  const contact = async () => (await api('contacts?user='+user))[0]
  const path = 'contacts/'+user
  await emit(dm(user,'COST53'))
  const first = await contact()
  assert.equal(first.unread,1)
  const pulse = (await api('notifications')).pulse
  assert.equal((await api('notifications?since='+pulse)).unchanged,true)
  await emit(dm(user,'hello'))
  await api('read/'+user,'POST',{ id:first.last_id })
  assert.equal((await contact()).unread,1)
  await api('read/'+user,'POST',{ id:(await contact()).last_id })
  assert.equal((await contact()).unread,0)
  const before = (await api('dashboard')).stats
  await api(path,'POST',{text:'manual'})
  const after = await api('dashboard')
  assert.equal(after.stats.total, before.total+1)
  assert.equal(after.stats.today, before.today+1)
  assert.equal((await api('contacts'))[0].user_id,user)
  await api(path,'PATCH',{tags:'lead'})
  await api(path,'PATCH',{tags:'lost',original:{tags:''}},409)
  await api(path,'PATCH',{paused:true,note:'internal only'})
  assert.equal((await contact()).tags,'lead')
  assert.equal((await contact()).note,'internal only')
  assert.ok(!(await api(path)).some(m=>m.content==='internal only'))
  await api('snippets','PUT',{items:['Welcome {username}']})
  assert.deepEqual(await api('snippets'),['Welcome {username}'])
  await api('snippets','PUT',{items:Array(31).fill('x')},400)
  await api(path,'DELETE',{confirm:user})
  for (const table of ['extra_sends','contact_info']) {
    assert.equal(await db.prepare('SELECT count(*) AS n FROM '+table+' WHERE user_id=?').bind(user).first('n'),0)
  }
})

test('v0.5 failed check preserves the previous successful setup but a different host is not connected', async () => {
  assert.equal((await api('test','POST',{})).ok,true)
  external.tokenFailed = true
  try {
    assert.equal((await api('test','POST',{})).ok,false)
    const state = await api('state')
    assert.ok(state.tested)
    assert.equal(state.attention,true)
  } finally { external.tokenFailed = false }
  await db.prepare("UPDATE settings SET value='https://other.test/webhook' WHERE key='verified'").run()
  const state = await api('state')
  assert.equal(state.previousWebhook,true)
  assert.equal(state.tested,null)
  await db.prepare("UPDATE settings SET value=? WHERE key='verified'").bind(base+'/webhook').run()
  assert.equal((await api('test','POST',{})).ok,true)
})

test('v0.5 UI hides filtered chats, sends only edits, and duplicates paused with independent options', async () => {
  const ui = runInNewContext(readFileSync('src/ui/app.client','utf8')+'\npanel()',{
    document:{documentElement:{dataset:{}}},location:{pathname:'/',origin:base},
    localStorage:{getItem:()=>null},matchMedia:()=>({matches:false})
  })
  ui.person = { user_id:'1',username:'Ada',tags:'',paused:0,fields:'' }
  ui.inbox = [ui.person, {user_id:'2',username:'Deniz'}]
  ui.query = 'deniz'
  assert.equal(ui.chatVisible,false)
  ui.query = ''
  ui.editContact()
  ui.person.tags = 'lead'
  ui.contactForm.paused = true
  let patch
  ui.api = async (path,method,body) => { patch = body }
  ui.loadPeople = async () => {}
  ui.toast = () => {}
  await ui.personAction()
  assert.equal(patch.paused,true)
  assert.ok(!('tags' in patch))
  const rule = { id:1, name:'Example',active:1,options:{trigger:'dm'} }
  ui.$refs = {editor:{showModal(){}},fields:{}}
  ui.loadPosts = () => {}
  ui.duplicate(rule)
  assert.equal(ui.form.active,false)
  assert.equal(ui.form.id,undefined)
  ui.form.options.trigger = 'story'
  assert.equal(rule.options.trigger,'dm')
})

test('v0.6.2 profile block pauses Graph, keeps STOP and rules, alerts once and recovers', async () => {
  await api('account', 'POST', { account: '123', secret, token: facebookToken })
  await api('services','PUT',{kind:'telegram',enabled:true,chat:'-123',filters:'',emails:false,alerts:true,token:'123456789:'+randomUUID()})
  await api('system/check', 'POST', {})
  const snapshot = async () => (await db.prepare('SELECT * FROM automations ORDER BY id').all()).results
  const rules = await snapshot()
  const before = external.telegram.length
  external.metaFailure = { path:'/123', code:200, message:'API access blocked.' }
  try {
    const failed = await api('test', 'POST', {})
    assert.equal(failed.reason,'blocked')
    assert.equal(failed.stage,'profile')
    assert.equal(failed.verified,true)
    assert.equal(failed.code,200)
    assert.equal((await api('system')).protected,true)
    await api('system/check', 'POST', {})
    const n = external.graphCalls
    assert.equal(await emit(comment('601020','601021')), 'protected')
    assert.equal(await emit(dm('601022','hi')), 'protected')
    assert.equal(await emit(dm('601023','STOP')), 'stop')
    assert.ok(await db.prepare("SELECT 1 FROM opt_outs WHERE user_id='601023'").first())
    await api('media','GET',undefined,502)
    assert.equal(external.graphCalls,n)
    assert.equal(external.telegram.length,before+1)
  } finally { delete external.metaFailure }
  assert.equal((await api('system/check','POST',{})).status,'ok')
  assert.equal((await api('system')).protected,false)
  assert.equal((await api('test','POST',{})).ok,true)
  assert.equal(external.telegram.length,before+2)
  assert.match(external.telegram.at(-1).text,/erişim geri geldi/)
  assert.deepEqual(await snapshot(),rules)
  assert.equal((await api('media')).posts.length,10)
})

test('v0.6.2 scoped permissions and throttling do not pause all sends, explicit blocks do', async () => {
  try {
    external.metaFailure = {path:'/subscribed_apps',code:200,message:'Insufficient scope'}
    const subscription = await api('test','POST',{})
    assert.equal(subscription.stage,'subscription')
    assert.equal(subscription.reason,'permission')
    assert.equal((await api('system')).protected,false)
    external.metaFailure = {path:'/123',code:4,message:'Limited'}
    assert.equal((await api('system/check','POST',{})).status,'limit')
    assert.equal((await api('system')).protected,false)
    external.metaFailure = {path:'/media',code:200,message:'API access blocked.'}
    await api('media','GET',undefined,502)
    assert.equal((await api('system')).protected,true)
    external.metaFailure = {path:'/123',code:10,message:'Permission denied'}
    assert.equal((await api('system/check','POST',{})).status,'permission')
    assert.equal((await api('system')).protected,true)
  } finally { delete external.metaFailure }
  assert.equal((await api('test','POST',{})).ok,true)
})

test('v0.6.2 pre-launch check only accepts a new signed comment for the chosen rule', async () => {
  const ui = runInNewContext(readFileSync('src/ui/app.client','utf8')+'\npanel()',{
    document:{documentElement:{dataset:{}}},location:{pathname:'/',origin:base},
    localStorage:{getItem:()=>null},matchMedia:()=>({matches:false})
  })
  const rule = await create({trigger:'comment'},{keywords:'ready062',media_id:'620001'})
  ui.run = f => f()
  ui.api = api
  await ui.observe(true)
  ui.launchRule = String(rule.id)
  assert.equal(ui.accepted,false)
  assert.equal(await event(comment('620002','620003','ready062','620001'),'bad'),403)
  await ui.observe(false)
  assert.equal(ui.accepted,false)
  assert.equal(await emit(comment('620004','620005','ready062','620001')),'sent')
  await ui.observe(false)
  assert.equal(ui.accepted,true)
  assert.equal(ui.received,false)
  ui.launchRule = '999999'
  assert.equal(ui.accepted,false)
  await ui.observe(true)
  ui.launchRule = String(rule.id)
  assert.equal(ui.accepted,false)
  assert.match(ui.advice('blocked'),/engelledi/)
  ui.lang = 'en'
  assert.match(ui.advice('blocked'),/blocked/)
})

test('Optional profile images respect STOP, consent, CDN allowlist and DM protection', async () => {
  await db.prepare("INSERT INTO contacts(user_id,last_in) VALUES ('91001',1),('91002',1),('91003',1),('91004',0),('91005',1)").run()
  await db.prepare("INSERT INTO opt_outs(user_id) VALUES ('91005')").run()
  const photo = async id => (await api('contacts/'+id+'/photo')).url
  const n = external.graphCalls
  for (const id of ['91004','91005','91006']) assert.equal(await photo(id),'')
  assert.equal(external.graphCalls,n)
  assert.equal(await photo('91001'),'https://test.cdninstagram.com/91001.jpg')
  assert.equal(await photo('91002'),'')
  assert.equal(await photo('91003'),'')
  external.metaFailure = {path:'/91001',code:200,message:'API access blocked.'}
  try {
    assert.deepEqual(await api('contacts/91001/photo'), { url: '', backoff: true })
    external.metaFailure = {path:'/91001',code:4,message:'Rate limited'}
    assert.deepEqual(await api('contacts/91001/photo'), { url: '', backoff: true })
    external.metaFailure = {path:'/91001',code:10,message:'Insufficient permissions'}
    assert.deepEqual(await api('contacts/91001/photo'), { url: '', backoff: false })
    assert.equal((await api('system')).protected,false)
  } finally { delete external.metaFailure }
})

const tick7 = async () => (await mf.getWorker()).scheduled({
  scheduledTime: Date.UTC(2026, 11, 23, 8, 3), cron: '* * * * *',
})
const waitQueue = async () => db.prepare("INSERT OR REPLACE INTO settings VALUES('queue_until',unixepoch()+120)").run()
const resumeQueue = async () => db.prepare("DELETE FROM settings WHERE key='queue_until'").run()
const incoming7 = id => comment(id, id, 'drop07 secret text', '770000')

test('v0.7 encrypted overflow survives receipt rotation and runs once on a cron wakeup', async () => {
  await create({trigger:'comment'}, {keywords:'drop07',media_id:'770000'})
  await waitQueue()
  const n = calls.length
  assert.equal(await event(incoming7('770001')),200)
  const q = await db.prepare("SELECT * FROM delivery_queue WHERE recipient='770001'").first()
  assert.equal(q.state,'ready')
  assert.doesNotMatch(q.body,/secret text|ipek|drop07/)
  assert.ok(q.body.length>40)
  const metrics = (await api('system')).queue
  assert.ok(metrics.ready>=1)
  assert.ok(metrics.until*1000>Date.now())
  assert.doesNotMatch(JSON.stringify(metrics), /770001|secret text|drop07/)
  await tick7()
  assert.equal(calls.length,n)
  await db.prepare('DELETE FROM webhook_logs WHERE id=?').bind(q.receipt).run()
  await resumeQueue()
  await tick7()
  await tick7()
  assert.equal(calls.length,n+1)
  assert.deepEqual(calls.at(-1).recipient,{comment_id:'770001'})
  assert.equal(await emit(incoming7('770001')),'duplicate')
})

test('v0.7 a paused batch drains in order across cron wakes without duplicate sends', async () => {
  const ids = Array.from({ length: 7 }, (_, i) => String(771100 + i))
  const n = calls.length
  await waitQueue()
  assert.equal(await event({ changes: ids.flatMap(id => incoming7(id).changes) }), 200)
  assert.equal((await api('system')).queue.ready, ids.length)
  assert.equal(calls.length, n)
  await resumeQueue()
  for (let i = 0; i < ids.length; i++) await tick7()
  assert.deepEqual(calls.slice(n).map(c => c.recipient.comment_id), ids)
  assert.equal((await api('system')).queue.ready, 0)
})

test('v0.7 STOP takes precedence over queued work, including mixed batches', async () => {
  await waitQueue()
  const n = calls.length
  await event(incoming7('770002'))
  await event({...incoming7('770003'),messaging:[...dm('770002','STOP').messaging,...dm('770003','DURDUR').messaging]})
  for (const id of ['770002','770003'])
    assert.ok(await db.prepare('SELECT 1 FROM opt_outs WHERE user_id=?').bind(id).first())
  await resumeQueue()
  await tick7()
  await tick7()
  assert.equal(calls.length,n)
})

test('v0.7 expired and interrupted jobs go to review with no content or automatic resend', async () => {
  await waitQueue()
  const n = calls.length
  for (const id of ['770004','770005']) await event(incoming7(id))
  await db.prepare("UPDATE delivery_queue SET created=unixepoch()-901 WHERE recipient='770004'").run()
  await db.prepare("UPDATE delivery_queue SET started=unixepoch()-301,state='working' WHERE recipient='770005'").run()
  await resumeQueue()
  await tick7()
  const issues = (await api('system')).queue.issues.map(i=>i.issue)
  assert.ok(issues.includes('stale') && issues.includes('interrupted'))
  assert.equal(await db.prepare("SELECT count(*) n FROM delivery_queue WHERE state='review' AND (recipient<>'' OR body<>'')").first('n'),0)
  await tick7()
  assert.equal(calls.length,n)
})

test('v0.7 rate limit holds new jobs, stops bypass the hold, disabled rules remain disabled', async () => {
  const rule = await create({trigger:'comment'}, {keywords:'qtest7',media_id:'770111'})
  assert.equal(await emit(comment('77999','77999','qtest7','770111')),'send_error')
  const n = calls.length
  assert.ok((await api('system')).queue.until*1000>Date.now())
  await event(comment('770007','770007','qtest7','770111'))
  await db.prepare('UPDATE automations SET active=0 WHERE id=?').bind(rule.id).run()
  await resumeQueue()
  await tick7()
  assert.equal(calls.length,n)
  assert.equal(await db.prepare('SELECT active FROM automations WHERE id=?').bind(rule.id).first('active'),0)
})

test('v0.7 reopening a populated pre-queue database preserves active and paused rules, chats and STOP', async () => {
  const legacy = start()
  try {
    const d = await legacy.getD1Database('DB')
    const sql = readFileSync('schema.sql','utf8').replace(/-- 0\.7:[\s\S]*?queue_contact[^;]*;/,'')
    await d.batch(sql.replace(/^--.*$/gm,'').split(';').map(q=>q.trim()).filter(Boolean).map(q=>d.prepare(q)))
    await d.prepare("INSERT INTO automations(name,keywords,opening,active) VALUES('old','x','Hi',1),('off','y','Bye',0)").run()
    await d.prepare("INSERT INTO contacts(user_id,username,paused) VALUES('78','demo',1)").run()
    await d.prepare("INSERT INTO inbox(user_id,direction,content) VALUES('78','in','preserve')").run()
    await d.prepare("INSERT INTO opt_outs(user_id) VALUES('79')").run()
    const snapshot = async () => Promise.all(['automations','contacts','inbox','opt_outs'].map(async t =>
      (await d.prepare('SELECT * FROM '+t).all()).results))
    const before = await snapshot()
    assert.equal(await d.prepare("SELECT name FROM sqlite_master WHERE name='delivery_queue'").first(),null)
    for(let i=0;i<2;i++) await legacy.dispatchFetch(base+'/api/state')
    assert.equal(await d.prepare('SELECT count(*) n FROM delivery_queue').first('n'),0)
    assert.deepEqual(await snapshot(),before)
  } finally { await legacy.dispose() }
})

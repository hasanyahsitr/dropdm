// Run after npm run smoke. No remote resources, real credentials or live DMs.
import { createHmac } from 'node:crypto'
import assert from 'node:assert/strict'
import { start, calls, facebookToken, password } from './runtime.mjs'

const mf = start(true)
let cookie = ''
async function post(path, value) {
  const body = JSON.stringify(value)
  const headers = { cookie, 'content-type': 'application/json' }
  if (path === '/webhook')
    headers['X-Hub-Signature-256'] = 'sha256=' + createHmac('sha256', password).update(body).digest('hex')
  const res = await mf.dispatchFetch('https://dropdm.test' + path, { method: 'POST', headers, body })
  assert.ok(res.ok, path + ' ' + res.status)
  cookie = res.headers.get('set-cookie')?.split(';')[0] || cookie
  await res.text()
  return ['reads', 'writes'].map((key) => Number(res.headers.get('x-' + key)))
}
let seq = 1000
async function flow(text) {
  const user = String(++seq)
  const event = (content) => post('/webhook', { object: 'instagram', entry: [{ id: '123', ...content }] })
  const before = calls.length
  const usage = await event({ changes: [{ field: 'comments', value: {
    id: user, text, from: { id: user, username: 'demo' }, media: { id: '42' },
  } }] })
  if (text === 'guide') {
    const payload = calls.at(-1).message.quick_replies[0].payload
    const tap = await event({ messaging: [{ sender: { id: user }, timestamp: Date.now(),
      message: { mid: 'tap-' + user, text: 'Get', quick_reply: { payload } },
    }] })
    tap.forEach((n, i) => usage[i] += n)
  }
  assert.equal(calls.length - before, { skip: 0, price: 1, guide: 2 }[text])
  return usage
}
try {
  await post('/api/login', { password })
  await post('/api/account', { token: facebookToken, account: '123', secret: password })
  await post('/api/automations', { name: 'Price', keywords: 'price', opening: 'Hello' })
  await post('/api/automations', { name: 'Guide', keywords: 'guide', opening: 'Ready?', button: 'Get', followup: 'https://example.com' })
  for (let i = 0; i < 20; i++) await flow('skip')
  for (const type of ['skip', 'price', 'guide']) {
    const totals = [0, 0]
    for (let i = 0; i < 10; i++)
      (await flow(type)).forEach((n, j) => totals[j] += n)
    const writes = totals[1] / 10
    console.log(type, 'reads', totals[0] / 10, 'writes', writes)
    // D1 can add a fractional average when page allocation or index updates vary.
    assert.equal(Math.round(writes), { skip: 5, price: 24, guide: 51 }[type], 'Review the free-tier estimates on the site')
  }
} finally {
  await mf.dispose()
}

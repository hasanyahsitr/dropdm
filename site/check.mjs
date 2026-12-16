import './build.mjs'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'

const read = (path) => readFileSync('dist' + path, 'utf8')
const origin = 'https://dropdm.example'
for (const [path, lang] of [
  ['/', 'tr'],
  ['/en/', 'en'],
  ['/privacy/', 'tr'],
  ['/en/privacy/', 'en'],
]) {
  const html = read(path + 'index.html')
  assert.ok(html.includes('<html lang="' + lang + '">'))
  assert.doesNotMatch(html, /workers\.dev|(?:EAA|IGA)[\w-]{25,}|ADMIN_PASSWORD\s*=/)
  assert.deepEqual(
    [...html.matchAll(/<script\b[^>]*>/g)].map((m) => m[0]),
    ['<script src="/ui.js" defer>'],
  )
  for (const [, attr, ref] of html.matchAll(/\b(src|href)="([^"]+)"/g)) {
    const url = new URL(ref, origin + path)
    if (url.origin !== origin) {
      assert.equal(attr, 'href')
      assert.equal(url.protocol, 'https:')
      continue
    }
    const target = url.pathname + (url.pathname.endsWith('/') ? 'index.html' : '')
    assert.ok(statSync('dist' + target).size > 0, ref)
    if (url.hash) assert.ok(read(target).includes('id="' + url.hash.slice(1) + '"'), ref)
  }
  if (!path.includes('privacy')) {
    assert.equal((html.match(/class="shot"/g) || []).length, 10)
    assert.ok(html.includes('id="try"'))
    assert.ok(html.includes('https://deploy.workers.cloudflare.com/'))
  }
}
assert.match(read('/_headers'), /default-src 'none'/)
assert.doesNotMatch(read('/ui.js'), /\b(?:fetch|XMLHttpRequest|sendBeacon|WebSocket)\b/)
console.log('Dört sayfa, yerel bağlantılar, demo ve kaynaklar doğrulandı.')

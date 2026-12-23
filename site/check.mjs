import './build.mjs'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'

const read = (path) => readFileSync('dist' + path, 'utf8')
const origin = 'https://dropdm.example'
const badge = 'https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1367201&amp;theme=light'
assert.ok(read('/_headers').includes("img-src 'self' " + badge.split('?')[0] + ';'))
for (const [path, lang] of [
  ['/', 'tr'],
  ['/en/', 'en'],
  ['/privacy/', 'tr'],
  ['/en/privacy/', 'en'],
]) {
  const html = read(path + 'index.html')
  const badges = [...html.matchAll(/<a class="hunt-badge"[^>]*>.*?<\/a>/g)]
  assert.equal(badges.length, path.includes('privacy') ? 0 : 1)
  if (badges.length) {
    const link = badges[0][0]
    assert.ok(link.includes('href="https://www.producthunt.com/products/dropdm"'))
    assert.ok(link.includes('<img src="' + badge + '"'))
    assert.ok(link.includes('referrerpolicy="no-referrer"'))
    assert.ok(link.includes(lang === 'tr' ? 'alt="DropDM’i Product Hunt’ta incele"' : 'alt="View DropDM on Product Hunt"'))
  }
  assert.ok(html.includes('<html lang="' + lang + '">'))
  const canonical = 'https://dropdm.aeonavis.io' + path
  assert.ok(html.includes('rel="canonical" href="' + canonical + '"'))
  assert.ok(html.includes('property="og:url" content="' + canonical + '"'))
  assert.ok(read('/sitemap.xml').includes('<loc>' + canonical + '</loc>'))
  assert.ok(read('/robots.txt').includes('https://dropdm.aeonavis.io/sitemap.xml'))
  const card = '/assets/share-' + lang + '.jpg'
  assert.ok(html.includes('https://dropdm.aeonavis.io' + card))
  assert.ok(statSync('dist' + card).size > 0)
  const footer = html.split('<footer>')[1].split('</footer>')[0]
  assert.ok(footer.includes('Hasan Yahşi') && footer.includes('https://aeonavis.com'))
  assert.doesNotMatch(html, /workers\.dev|(?:EAA|IGA)[\w-]{25,}|ADMIN_PASSWORD\s*=/)
  assert.deepEqual(
    [...html.matchAll(/<script\b[^>]*>/g)].map((m) => m[0]),
    ['<script src="/ui.js" defer>'],
  )
  for (const [, attr, ref] of html.matchAll(/\b(src|href)="([^"]+)"/g)) {
    const url = new URL(ref, origin + path)
    if (url.origin !== origin) {
      if (attr === 'src' && ref === badge && badges.length) continue
      assert.equal(attr, 'href')
      assert.ok(
        url.protocol === 'https:' ||
          ref === 'mailto:hasan@hasanyahsi.com?subject=DropDM%20Kurulum%20Destegi',
      )
      continue
    }
    const target = url.pathname + (url.pathname.endsWith('/') ? 'index.html' : '')
    assert.ok(statSync('dist' + target).size > 0, ref)
    if (url.hash) assert.ok(read(target).includes('id="' + url.hash.slice(1) + '"'), ref)
  }
  if (!path.includes('privacy')) {
    assert.ok(html.includes('id="meta-access"') && html.includes('API access blocked'))
    assert.ok(html.includes(lang === 'tr' ? 'Yayın öncesi DM testi' : 'Pre-launch DM test'))
    for (const screen of ['editor', 'inbox', 'overview', 'queue']) {
      assert.ok(html.includes('data-screen="' + screen + '"'))
      assert.ok(html.includes('id="view-' + screen + '"'))
    }
    const images = [...html.matchAll(/src="(\/assets\/[^"]+\.png)"/g)]
    assert.equal(images.length, 16)
    assert.ok(html.includes('id="reels"') && html.includes('href="#reels"'))
    assert.ok(html.includes('/assets/' + lang + '-reel-v6-'))
    assert.ok(html.includes('https://dropdm.example.com/mcp'))
    const prompt = html.split('id="reel-prompt"')[1].split('</textarea>')[0]
    const reelApps = html.split('class="reel-apps"')[1].split('</div>')[0]
    for (const name of ['Claude', 'Gemini', 'ChatGPT', 'Grok Build', 'Cursor', 'Antigravity', 'Codex'])
      assert.ok(reelApps.includes('<summary>' + name + '</summary>'), name)
    for (const word of ['create_automation', 'active=false', 'options.next=true', 'media_id', lang === 'tr' ? 'onay' : 'approval']) assert.ok(prompt.includes(word))
    for (const [,path] of images) assert.match(path, /-[a-f0-9]{12}\.png$/)
    const guides = [...html.matchAll(/data-copy="(guide-[\w-]+)"/g)].map((match) => match[1])
    assert.equal(new Set(guides).size, 15)
    for (const id of guides) {
      const instructions = html.split('id="' + id + '"')[1].split('</textarea>')[0]
      for (const item of ['2FA', 'OAuth', lang === 'tr' ? 'Güvenlik kuralları' : 'Safety rules'])
        assert.ok(instructions.includes(item), id)
    }
    const pitch = html.split('class="pitch"')[1].split('class="actions"')[0]
    for (const name of ['ChatGPT', 'Claude', 'Gemini CLI', 'Grok Build', 'Cursor', 'Antigravity', 'n8n', 'Make', 'Zapier'])
      assert.ok(pitch.includes(name), name)
    assert.ok(html.includes('href="#capacity"') && html.includes('id="dm-count"'))
    assert.equal((html.match(/class="shot"/g) || []).length, 11)
    assert.doesNotMatch(html, /id="demo"|#demo|unsplash|James Dant|id="try"/i)
    assert.equal((html.match(/role="tab"/g) || []).length, 3)
    assert.ok(html.includes('id="prompt"'))
    assert.ok(html.includes('messaging_postbacks'))
    assert.ok(html.includes('id="copy"'))
    assert.ok(html.includes('mailto:hasan@hasanyahsi.com?subject=DropDM%20Kurulum%20Destegi'))
    for (const keyword of ['comments','messages','live_comments','mentions','messaging_postbacks','Verify Token','App Secret','Business Portfolio','2FA','Published','OAuth']) assert.ok(html.split('id="prompt"')[1].split('</textarea>')[0].includes(keyword), keyword)
    assert.ok(html.includes('https://deploy.workers.cloudflare.com/'))
  }
}
assert.match(read('/_headers'), /default-src 'none'/)
assert.doesNotMatch(read('/ui.js'), /\b(?:fetch|XMLHttpRequest|sendBeacon|WebSocket)\b/)
assert.ok(statSync('dist/en/demo/reel-to-rule.mp4').size > 1000000)
assert.ok(read('/en/demo/index.html').includes('reel-to-rule.mp4'))
assert.match(read('/_headers'), /media-src 'self'/)
console.log('Dört sayfa ve video demosu, yerel bağlantılar, kurulum merkezi ve kaynaklar doğrulandı.')

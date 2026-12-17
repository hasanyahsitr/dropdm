import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { page, landing, privacyText, origin } from './views.mjs'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
cpSync('public', 'dist', { recursive: true })
// Content-based file names keep cached guide images in sync with the current build.
function render(html) {
  return html.replace(/src="\/assets\/([\w-]+)\.png"/g, (_, name) => {
    const source = 'dist/assets/' + name + '.png'
    const hash = createHash('sha256').update(readFileSync(source)).digest('hex').slice(0, 12)
    const path = '/assets/' + name + '-' + hash + '.png'
    cpSync(source, 'dist' + path)
    return 'src="' + path + '"'
  })
}
for (const lang of ['en', 'tr']) {
  cpSync('../docs/inbox-' + lang + '.png','dist/assets/' + lang + '-inbox-v5.png')
  const out = lang === 'en' ? 'dist/en' : 'dist'
  mkdirSync(out + '/privacy', { recursive: true })
  writeFileSync(out + '/index.html', render(page(lang, false, landing(lang))))
  writeFileSync(out + '/privacy/index.html', page(lang, true, privacyText(lang)))
}
writeFileSync(
  'dist/404.html',
  '<!doctype html><html lang="tr"><meta charset="utf-8"><title>404 · DropDM</title><h1>404</h1><a href="/">DropDM</a></html>',
)

const urls = ['/', '/en/', '/privacy/', '/en/privacy/']
writeFileSync('dist/robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n')
writeFileSync('dist/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  urls.map(path => '<url><loc>' + origin + path + '</loc></url>').join('') + '</urlset>\n')

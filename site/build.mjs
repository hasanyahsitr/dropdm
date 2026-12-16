import { cpSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { page, landing, privacyText } from './views.mjs'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
cpSync('public', 'dist', { recursive: true })
for (const lang of ['en', 'tr']) {
  const out = lang === 'en' ? 'dist/en' : 'dist'
  mkdirSync(out + '/privacy', { recursive: true })
  writeFileSync(out + '/index.html', page(lang, false, landing(lang)))
  writeFileSync(out + '/privacy/index.html', page(lang, true, privacyText(lang)))
}
writeFileSync(
  'dist/404.html',
  '<!doctype html><html lang="tr"><meta charset="utf-8"><title>404 · DropDM</title><h1>404</h1><a href="/">DropDM</a></html>',
)

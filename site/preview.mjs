import './build.mjs'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname } from 'node:path'
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
}
const policy = readFileSync('public/_headers', 'utf8').match(/Content-Security-Policy: (.*)/)[1]
const port = Number(process.env.PORT || 4173)
createServer((req, res) => {
  let { pathname: p } = new URL(req.url, 'http://localhost')
  if (!/^\/[a-zA-Z0-9._/-]*$/.test(p) || p.includes('..') || p.endsWith('_headers'))
    return res.writeHead(404).end()
  if (['/en', '/privacy', '/en/privacy', '/en/demo'].includes(p))
    return res.writeHead(302, { Location: p + '/' }).end()
  if (p.endsWith('/')) p += 'index.html'
  try {
    const data = readFileSync('dist' + p)
    res.writeHead(200, {
      'Content-Type': types[extname(p)] || 'application/octet-stream',
      'Content-Security-Policy': policy,
      'Cache-Control': 'no-store',
    })
    res.end(data)
  } catch {
    res.writeHead(404).end('404')
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))

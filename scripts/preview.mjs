// Deliberately strict. A missing file must fail instead of serving the app shell.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
const base = '/classic-physique-os/'
const port = Number(process.env.FORMA_PORT ?? 4178)
const root = resolve('dist')
await stat(resolve(root, 'index.html'))
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
}
export async function serveStatic(req, res, transform = (_file, content) => content) {
  try {
    const path = new URL(req.url, 'http://127.0.0.1').pathname
    if (path === base.slice(0, -1)) {
      res.writeHead(301, { Location: base })
      res.end()
      return
    }
    if (!path.startsWith(base) || !['GET', 'HEAD'].includes(req.method)) throw Error()
    const file = resolve(root, decodeURIComponent(path.slice(base.length) || 'index.html'))
    if (!file.startsWith(root + sep) || !Object.hasOwn(types, extname(file))) throw Error()
    const bytes = transform(file, await readFile(file))
    res.writeHead(200, {
      'Content-Type': types[extname(file)],
      'Cache-Control': 'no-store',
      'Content-Length': bytes.byteLength,
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(req.method === 'HEAD' ? undefined : bytes)
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' })
    res.end('Not found')
  }
}
export function preview(requestedPort = 0) {
  const app = createServer(serveStatic)
  return new Promise((done, reject) => {
    app.once('error', reject)
    app.listen(requestedPort, '127.0.0.1', () => {
      const url = 'http://127.0.0.1:' + app.address().port + base
      done({ url, close: () => app.close() })
    })
  })
}
if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const { url } = await preview(port)
  console.log('FORMA production preview at ' + url)
}

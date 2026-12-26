// Check the actual HTTP response of every resource named by the generated worker.
// No credentials, page scripts, personal records or browser storage are involved.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const mime = {
  '.js': /javascript|ecmascript/,
  '.css': /text\/css/,
  '.html': /text\/html/,
  '.webmanifest': /application\/(?:manifest\+json|json)/,
  '.svg': /image\/svg\+xml/,
  '.png': /image\/png/,
  '.webp': /image\/webp/,
  '.woff2': /font\/woff2|application\/(?:font-woff2?|octet-stream)/,
}
async function probe(base) {
  assert(base.pathname.endsWith('/') && !base.search && !base.hash, 'Use the site root with a trailing slash')
  assert(base.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(base.hostname), 'HTTPS required')
  function underSite(path) {
    const u = new URL(path, base)
    assert(u.href.startsWith(base.href), 'Outside site scope: ' + path)
    return u
  }
  async function load(path) {
    const url = underSite(path)
    const res = await fetch(url, { redirect: 'error', cache: 'no-cache', signal: AbortSignal.timeout(30000) })
    assert.equal(res.status, 200, 'HTTP ' + res.status + ' for ' + url.href)
    const type = res.headers.get('content-type') ?? ''
    assert.match(type, mime[extname(path) || '.html'], 'Wrong media type for ' + path + ' (' + type + ')')
    const data = Buffer.from(await res.arrayBuffer())
    assert(data.byteLength > 0, 'Empty response for ' + path)
    return data
  }
  const [index, worker] = await Promise.all([load('./'), load('./sw.js')])
  const sw = worker.toString('utf8')
  const entries = sw.match(/^const files=(\[.+\])$/m)?.[1]
  const version = sw.match(/CACHE=PREFIX\+"(forma-[a-f0-9]+)"/)?.[1]
  assert(entries && version, 'Worker or cache version is missing')
  if (process.argv[3] !== undefined) {
    assert.match(process.argv[3], /^forma-[a-f0-9]{16}$/, 'Expected a valid build version')
    assert.equal(version, process.argv[3], 'The site is serving a different release')
  }
  const names = JSON.parse(entries)
  const checksums = JSON.parse(sw.match(/^const checksums=(\{.+\})$/m)?.[1] ?? '{}')
  assert.deepEqual(Object.keys(checksums).sort(), [...names].sort(), 'Missing resource checksums')
  assert(names.length === new Set(names).size && names.length >= 35, 'Incomplete or duplicated worker list')
  for (const required of [
    './index.html',
    './manifest.webmanifest',
    './images/hero.webp',
    './images/atlas.webp',
    './images/poses.webp',
  ])
    assert(names.includes(required), 'Missing ' + required)
  const cache = new Map()
  let cursor = 0
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (cursor < names.length) {
        const path = names[cursor++]
        cache.set(path, await load(path))
      }
    }),
  )
  const checked = (name) => {
    const u = underSite(name)
    const key = './' + u.href.slice(base.href.length)
    assert(cache.has(key), 'Uncached HTML or manifest reference: ' + name)
  }
  assert(index.equals(cache.get('./index.html')), 'Base URL is serving a different shell')
  for (const [, ref] of index.toString().matchAll(/(?:href|src)="([^"]+)"/g)) checked(ref)
  const manifest = JSON.parse(cache.get('./manifest.webmanifest'))
  for (const field of ['start_url', 'scope']) assert.equal(underSite(manifest[field]).href, base.href)
  for (const icon of manifest.icons) checked(icon.src)
  const hash = createHash('sha256').update(await readFile(new URL('./worker.mjs', import.meta.url)))
  let bytes = 0
  for (const name of names) {
    const file = cache.get(name)
    assert.equal(
      'sha256-' + createHash('sha256').update(file).digest('base64'),
      checksums[name],
      'Content mismatch for ' + name,
    )
    hash.update(name).update(file)
    bytes += file.byteLength
  }
  assert.equal(
    'forma-' + hash.digest('hex').slice(0, 16),
    version,
    'Assets do not match the worker release. Check CDN propagation and script version.',
  )
  console.log(
    'HTTP 200',
    base.href,
    version,
    cache.size,
    'assets,',
    bytes,
    'bytes,',
    manifest.icons.length,
    'icons',
  )
}
const local = process.argv[2] ? undefined : await (await import('./preview.mjs')).preview()
try {
  await probe(new URL(local?.url ?? process.argv[2]))
} finally {
  local?.close()
}

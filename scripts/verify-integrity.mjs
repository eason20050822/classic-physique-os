// Simulate CDN nodes returning a new worker with an old HTML document, then
// a damaged image. All responses return 200. Neither revision may replace the
// working release, even after all clients close.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { expect } from '@playwright/test'
import { serveStatic } from './preview.mjs'

export async function verifyIntegrity(browser) {
  let damage = ''
  let changed = 0
  const base = '/classic-physique-os/'
  const server = createServer((req, res) => {
    if (req.url === '/observer') {
      res.writeHead(200, { 'Content-Type': 'text/html' })
      res.end('<!doctype html><title>Cache</title><link rel="icon" href="data:,">')
      return
    }
    void serveStatic(req, res, (_file, bytes) => {
      if (damage && req.url === base + 'sw.js')
        return Buffer.from(bytes.toString().replace(/forma-[a-f0-9]{16}/, 'forma-bad-' + changed))
      if (damage && req.url === base + damage) {
        changed++
        if (damage === 'index.html')
          return Buffer.from(bytes.toString().replace(/src="\.\/assets\//, 'src="./old-release/'))
        return Buffer.concat([bytes, Buffer.from('stale')])
      }
      return bytes
    })
  })
  const context = await browser.newContext({ locale: 'zh-CN' })
  try {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const root = 'http://127.0.0.1:' + server.address().port
    const scope = root + base
    const observer = await context.newPage()
    await observer.goto(root + '/observer')
    const page = await context.newPage()
    await page.goto(scope + '#/settings/options')
    await expect(page.getByRole('main')).toContainText('离线就绪', { timeout: 30000 })
    const readKeys = () => observer.evaluate(() => caches.keys())
    const keys = await readKeys()
    assert.equal(keys.length, 1)
    for (const [index, path] of ['index.html', 'images/poses.webp'].entries()) {
      damage = path
      const state = await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready
        const finished = new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Worker update stalled')), 25000)
          registration.addEventListener(
            'updatefound',
            () => {
              const installing = registration.installing
              const check = () => {
                if (installing.state !== 'installing') {
                  clearTimeout(timer)
                  resolve(installing.state)
                }
              }
              installing.addEventListener('statechange', check)
              check()
            },
            { once: true },
          )
        })
        await registration.update()
        return finished
      })
      assert.equal(changed, index + 1)
      assert.equal(state, 'redundant', 'Accepted a corrupt ' + path)
      await expect.poll(readKeys).toEqual(keys)
    }
    damage = ''
    await page.close()
    await context.setOffline(true)
    const reopened = await context.newPage()
    await reopened.goto(scope + '#/nutrition/rice')
    await expect(reopened.getByRole('dialog')).toContainText('长粒白米')
    assert.deepEqual(await readKeys(), keys)
    console.log('PASS: stale HTML and damaged images with status 200 rejected, original PWA opens offline.')
  } finally {
    await context.close()
    server.close()
  }
}

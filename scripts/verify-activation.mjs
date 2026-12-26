// Force an overlap between the first install and a hard navigation. Keep the
// response pending until the new worker has finished claiming existing clients.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { expect } from '@playwright/test'
import { serveStatic } from './preview.mjs'

export async function verifyActivation(browser) {
  const base = '/classic-physique-os/'
  const assetRequested = Promise.withResolvers()
  const allowInstall = Promise.withResolvers()
  const allowNavigation = Promise.withResolvers()
  let visits = 0
  const server = createServer(async (req, res) => {
    if (req.url === '/observer') {
      res.writeHead(200, { 'Content-Type': 'text/html' })
      res.end('<!doctype html><title>Observer</title><link rel="icon" href="data:,">')
      return
    }
    if (req.url === base + 'images/poses.webp') {
      assetRequested.resolve()
      await allowInstall.promise
    }
    if (req.url === base && ++visits === 2) {
      allowInstall.resolve()
      await allowNavigation.promise
    }
    await serveStatic(req, res)
  })
  const context = await browser.newContext({ locale: 'zh-CN' })
  const faults = []
  context.on('page', (p) => p.on('pageerror', (e) => faults.push(e.message)))
  context.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) faults.push(m.text())
  })
  context.on('response', (r) => {
    if (r.status() >= 400) faults.push(r.status() + ' ' + r.url())
  })
  let deadline
  try {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const root = 'http://127.0.0.1:' + server.address().port
    const scope = root + base
    const observer = await context.newPage()
    await observer.goto(root + '/observer')
    const p = await context.newPage()
    // Hold only the worker installation. A hard navigation while a document
    // font is still downloading otherwise cancels that unrelated request.
    async function verifyPage() {
      await expect(p.getByRole('dialog')).toContainText('长粒白米')
      const failed = await p.evaluate(async () => {
        await document.fonts.ready
        return [...document.fonts].filter((face) => face.status === 'error').map((face) => face.family)
      })
      assert.deepEqual(failed, [])
    }
    await p.goto(scope + '#/nutrition/rice', { waitUntil: 'domcontentloaded' })
    await verifyPage()
    await Promise.race([
      assetRequested.promise,
      new Promise((_, reject) => {
        deadline = setTimeout(
          () => reject(new Error('First installation did not request the pose atlas')),
          20000,
        )
      }),
    ])
    clearTimeout(deadline)
    const complete = async () => {
      await observer.waitForFunction(
        async (url) => (await navigator.serviceWorker.getRegistration(url))?.active?.state === 'activated',
        scope,
        { timeout: 20000 },
      )
      allowNavigation.resolve()
    }
    await Promise.all([complete(), p.reload()])
    assert.equal(visits, 2)
    await verifyPage()
    await p.waitForFunction((url) => navigator.serviceWorker.controller?.scriptURL === url, scope + 'sw.js', {
      timeout: 10000,
    })
    await context.setOffline(true)
    await p.reload()
    await verifyPage()
    assert.deepEqual(faults, [])
    console.log('PASS: a page refreshed during first activation becomes controlled and reloads offline.')
  } finally {
    clearTimeout(deadline)
    allowInstall.resolve()
    allowNavigation.resolve()
    await context.close()
    server.close()
  }
}

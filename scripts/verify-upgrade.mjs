// Run only against a local build and an ephemeral browser profile.
// Use two cache namespaces and two versions of index.html without changing dist.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { basename } from 'node:path'
import { once } from 'node:events'
import { chromium, expect } from '@playwright/test'
import { serveStatic } from './preview.mjs'
import { verifyActivation } from './verify-activation.mjs'
import { verifyIntegrity } from './verify-integrity.mjs'

let revision = 'initial'
const source = await readFile('dist/index.html')
const edition = () =>
  Buffer.from(source.toString().replace('</head>', '<meta name="edition" content="' + revision + '"></head>'))
const digest = (bytes) => 'sha256-' + createHash('sha256').update(bytes).digest('base64')
const server = createServer((req, res) => {
  if (req.url === '/observer') {
    res.writeHead(200, { 'Content-Type': 'text/html' })
    res.end('<!doctype html><title>Observer</title><link rel="icon" href="data:,">')
    return
  }
  void serveStatic(req, res, (file, bytes) => {
    if (basename(file) === 'sw.js')
      return Buffer.from(
        bytes
          .toString()
          .replace(/forma-[a-f0-9]{16}/, 'forma-test-' + revision)
          .replace(digest(source), digest(edition())),
      )
    if (basename(file) === 'index.html') return edition()
    return bytes
  })
})
const browser = await chromium.launch()
try {
  await verifyActivation(browser)
  await verifyIntegrity(browser)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const root = 'http://127.0.0.1:' + server.address().port
  const scope = root + '/classic-physique-os/'
  const context = await browser.newContext({ locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
  const faults = []
  context.on('page', (page) => page.on('pageerror', (error) => faults.push(error.message)))
  context.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') faults.push(m.text())
  })
  context.on('response', (r) => {
    if (r.status() >= 400) faults.push(r.status() + ' ' + r.url())
  })
  const observer = await context.newPage()
  await observer.goto(root + '/observer')
  await observer.evaluate(() => caches.open('forma@unrelated-app@untouched').then(() => true))
  const first = await context.newPage()
  const settings = await context.newPage()
  const active = async (page, edition) => {
    await expect(page.locator('meta[name=edition]')).toHaveAttribute('content', edition)
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  }
  await first.goto(scope + '#/dashboard')
  await active(first, 'initial')
  await settings.goto(scope + '#/settings/options')
  await active(settings, 'initial')
  await expect(settings.getByRole('main')).toContainText('离线就绪', { timeout: 20000 })
  // Leave an unsaved entry open while the second tab checks for updates.
  await first.getByRole('button', { name: '快速记录' }).click()
  const weight = first.getByRole('dialog').getByRole('spinbutton', { name: /晨重/ })
  await weight.fill('88.1')
  revision = 'next'
  await settings.getByRole('button', { name: '检查更新' }).click()
  await expect(settings.getByRole('main')).toContainText('新版已下载', { timeout: 20000 })
  await expect(weight).toHaveValue('88.1')
  await active(first, 'initial')
  const registrations = () =>
    observer.evaluate(async (scope) => {
      const registration = await navigator.serviceWorker.getRegistration(scope)
      return {
        waiting: registration?.waiting?.state,
        active: registration?.active?.state,
        caches: (await caches.keys()).sort(),
      }
    }, scope)
  const old = 'forma@' + scope + '@forma-test-initial'
  const updated = 'forma@' + scope + '@forma-test-next'
  const unrelated = 'forma@unrelated-app@untouched'
  const pending = await registrations()
  assert.equal(pending.waiting, 'installed')
  assert.deepEqual(pending.caches, [old, updated, unrelated].sort())
  await settings.close()
  await weight.press('Enter')
  await expect(first.getByRole('dialog')).toHaveCount(0)
  await expect(first.getByRole('slider', { name: /体重趋势/ })).toHaveAttribute('aria-valuetext', /88\.1 kg/)
  // A last open client prevents early activation.
  assert.equal((await registrations()).waiting, 'installed')
  await first.close()
  await expect
    .poll(registrations, { timeout: 20000 })
    .toEqual({ waiting: undefined, active: 'activated', caches: [updated, unrelated].sort() })
  await context.setOffline(true)
  const after = await context.newPage()
  await after.goto(scope + '#/dashboard')
  await active(after, 'next')
  await expect(after.getByRole('slider', { name: /体重趋势/ })).toHaveAttribute('aria-valuetext', /88\.1 kg/)
  await after.reload()
  await expect(after.getByRole('slider', { name: /体重趋势/ })).toHaveAttribute('aria-valuetext', /88\.1 kg/)
  assert.deepEqual(faults, [])
  console.log(
    'PASS: two clients, pending release, in-progress input, cache scope isolation, offline update and diary reload.',
  )
} finally {
  await browser.close()
  server.close()
}

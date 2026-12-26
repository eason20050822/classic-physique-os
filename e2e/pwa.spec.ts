import { test, expect, visit, noOverflow, ready } from './fixture'
test('manifest, icons, app scope and worker survive a cold hash link under a repository path', async ({
  page,
  baseURL,
  request,
}) => {
  const base = new URL(baseURL!)
  await visit(page, 'nutrition/rice')
  const policy = page.locator('meta[http-equiv="Content-Security-Policy"]')
  await expect(policy).toHaveAttribute('content', /script-src 'self'/)
  await expect(page.getByRole('dialog')).toContainText('长粒白米')
  await page.reload()
  await ready(page)
  await expect(page.getByRole('dialog')).toContainText('长粒白米')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  const manifestURL = new URL(href!, base)
  expect(manifestURL.href).toBe(new URL('manifest.webmanifest', base).href)
  const response = await request.get(manifestURL.href)
  expect(response.status()).toBe(200)
  const manifest = await response.json()
  expect(new URL(manifest.start_url, manifestURL).href).toBe(base.href)
  expect(new URL(manifest.scope, manifestURL).href).toBe(base.href)
  expect(manifest.display).toBe('standalone')
  expect(manifest.icons.length).toBeGreaterThanOrEqual(3)
  for (const icon of manifest.icons) {
    const url = new URL(icon.src, manifestURL)
    expect(url.href.startsWith(base.href)).toBe(true)
    const image = await request.get(url.href)
    expect(image.status()).toBe(200)
    expect(image.headers()['content-type']).toContain('image/png')
    const png = await image.body()
    expect(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20)).toBe(icon.sizes)
  }
  const sw = await request.get(new URL('sw.js', base).href)
  expect(sw.status()).toBe(200)
  expect(sw.headers()['content-type']).toContain('javascript')
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL), { timeout: 30000 })
    .toBe(new URL('sw.js', base).href)
  const details = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    const keys = await caches.keys()
    const active = keys.find((k) => k.startsWith('forma@' + registration.scope + '@'))
    const urls = active ? (await (await caches.open(active)).keys()).map((r) => r.url) : []
    return { scope: registration.scope, urls }
  })
  expect(details.scope).toBe(base.href)
  expect(details.urls.length).toBeGreaterThan(35)
  expect(details.urls.every((url) => url.startsWith(base.href))).toBe(true)
  for (const path of [
    'index.html',
    'images/hero.webp',
    'manifest.webmanifest',
    'images/atlas.webp',
    'images/poses.webp',
    'icon-512.png',
  ])
    expect(details.urls).toContain(new URL(path, base).href)
})
test('offline check identifies and repairs a missing local image without touching the diary', async ({
  page,
  context,
}) => {
  await visit(page, 'settings/options')
  const main = page.getByRole('main')
  await expect(main).toContainText('离线就绪', { timeout: 50000 })
  const deleted = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    const name = (await caches.keys()).find((k) => k.startsWith('forma@' + registration.scope + '@'))
    if (!name) return false
    return (await caches.open(name)).delete(new URL('images/poses.webp', registration.scope))
  })
  expect(deleted).toBe(true)
  await page.reload()
  await ready(page)
  await expect(main).toContainText('还缺 1 项离线内容')
  await main.getByRole('button', { name: '补齐缓存' }).click()
  await expect(main).toContainText('离线就绪')
  await context.setOffline(true)
  try {
    const code = await page.evaluate(async () => {
      const res = await fetch('./images/poses.webp')
      return [res.status, res.headers.get('Content-Type')?.split(';')[0]]
    })
    expect(code).toEqual([200, 'image/webp'])
  } finally {
    await context.setOffline(false)
  }
})
test('a worker-controlled offline reload reaches an unvisited feature and stores a real log', async ({
  page,
  context,
}) => {
  await visit(page)
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 30000 })
    .toBe(true)
  await context.setOffline(true)
  try {
    await page.reload()
    await ready(page)
    await expect(page.getByText('离线使用中', { exact: false })).toBeVisible()
    await page.getByRole('button', { name: '开始训练' }).click()
    await expect(page.getByRole('main')).toContainText('正握高位下拉')
    await page.getByRole('button', { name: /记录第 1 组/ }).click()
    await expect(page.getByRole('timer')).toBeVisible()
    await page.getByRole('button', { name: '暂停计时' }).click()
    await page.getByRole('button', { name: '加时 30 秒' }).click()
    await expect(page.getByRole('button', { name: '继续计时' })).toBeVisible()
    await page.reload()
    await ready(page)
    await expect(page.getByRole('button', { name: '修改第 1 组' })).toBeVisible()
    await expect(page.getByRole('button', { name: '继续计时' })).toBeVisible()
    await page.getByRole('button', { name: '跳过', exact: true }).click()
    await page.getByRole('link', { name: '饮食管理' }).first().click()
    await expect(page.getByRole('main')).toContainText('备餐清单')
    await noOverflow(page)
  } finally {
    await context.setOffline(false)
  }
})

import { test, expect, visit, ready, noOverflow, onPhone } from './fixture'

test.use(onPhone)
test('check-in comparison switches angles, rejects invalid files and retains a compressed photo after refresh', async ({
  page,
}) => {
  await visit(page, 'checkin')
  const main = page.getByRole('main')
  const button = (name: string) => main.getByRole('button', { name, exact: true })
  await button('滑动').click()
  const slider = page.getByRole('slider', { name: '滑动对比正面照片' })
  await expect(slider).toBeVisible()
  await slider.press('Home')
  await expect(slider).toHaveValue('0')
  await slider.press('End')
  await expect(slider).toHaveValue('100')
  await button('背面').first().click()
  await expect(page.getByRole('slider', { name: '滑动对比背面照片' })).toBeVisible()
  await button('正面').first().click()
  const posts: string[] = []
  page.on('request', (r) => {
    if (r.method() !== 'GET') posts.push(r.url())
  })
  await button('编辑记录 2026-10-21').click()
  const dialog = page.getByRole('dialog')
  const choose = dialog.locator('input[aria-label="选择正面照片"]')
  await choose.setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
  await expect(dialog).toContainText('请选择 JPG、PNG 或 WebP')
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1800
    canvas.height = 2200
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#304258'
    ctx.fillRect(0, 0, 1800, 2200)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await choose.setInputFiles({
    name: 'local-only.png',
    mimeType: 'image/png',
    buffer: Buffer.from(image, 'base64'),
  })
  await expect(dialog).toContainText('正面已压缩')
  await dialog.getByLabel('形体笔记').fill('机位对齐 · 本地测试')
  await dialog.getByRole('button', { name: '保存记录', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await page.reload()
  await ready(page)
  const photo = main.locator('img[src^="data:image/jpeg"]').first()
  await expect(photo).toBeVisible()
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalHeight)).toBe(1600)
  await expect(main).toContainText('机位对齐 · 本地测试')
  expect(posts).toEqual([])
  await noOverflow(page)
})

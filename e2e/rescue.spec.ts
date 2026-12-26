import { test, expect, visit, ready, noOverflow } from './fixture'
test('a broken local archive stays protected and can be downloaded verbatim before a reset', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await visit(page)
  const invalid = '{"version":1,"person":{"name":"测试未完整档案"},"days":['
  const key = await page.evaluate((raw) => {
    const name = 'forma.' + location.pathname + '.v1.private'
    localStorage.setItem(name, raw)
    return name
  }, invalid)
  await page.reload()
  await ready(page)
  const main = page.getByRole('main')
  await expect(main).toContainText('个人档案无法读取，已阻止覆盖')
  await noOverflow(page)
  await page.getByRole('button', { name: /体验模式，切换/ }).click()
  await page.getByRole('button', { name: /新建个人档案/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const original = () => page.evaluate((k) => localStorage.getItem(k), key)
  expect(await original()).toBe(invalid)
  const waiting = page.waitForEvent('download')
  await main.getByRole('button', { name: '导出个人原始数据' }).click()
  const download = await waiting
  const content: Buffer[] = []
  for await (const chunk of await download.createReadStream()) content.push(Buffer.from(chunk))
  expect(Buffer.concat(content).toString('utf8')).toBe(invalid)
  const reset = main.getByRole('button', { name: '清除无法读取的个人档案' })
  page.once('dialog', (d) => void d.dismiss())
  await reset.click()
  expect(await original()).toBe(invalid)
  page.once('dialog', (d) => void d.accept())
  await reset.click()
  await expect(reset).toHaveCount(0)
  expect(await original()).toBeNull()
  await page.reload()
  await ready(page)
  await expect(main).not.toContainText('档案无法读取')
  await expect(main).toContainText('32天')
})

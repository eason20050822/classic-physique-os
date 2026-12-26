import { test, expect, visit, ready } from './fixture'

test('a second tab cannot overwrite a personal profile created after the demo opened', async ({
  page,
  context,
}) => {
  await visit(page)
  const second = await context.newPage()
  try {
    await visit(second)
    await second.getByRole('button', { name: /体验模式，切换/ }).click()
    await second.getByRole('button', { name: /新建个人档案/ }).click()
    const form = second.getByRole('dialog')
    await form.getByLabel('身高', { exact: false }).fill('170')
    await form.getByLabel('体重', { exact: false }).fill('71')
    await form.getByLabel('年龄', { exact: false }).fill('25')
    await form.getByRole('button', { name: '生成我的计划' }).click()
    await form.getByRole('button', { name: '开始使用' }).click()
    await expect(second.getByRole('main')).toContainText('71.0')
    await expect(page.getByRole('alert')).toContainText('另一标签更新了个人档案')
    await page.getByRole('button', { name: /体验模式，切换/ }).click()
    await page.getByRole('button', { name: /新建个人档案/ }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('alert')).toContainText('另一标签更新了个人档案')
    await page.reload()
    await ready(page)
    await expect(page.getByRole('main')).toContainText('71.0')
    const open = async (p: typeof page) => {
      await p.getByRole('button', { name: '快速记录' }).click()
      return p.getByRole('dialog')
    }
    const old = await open(page)
    await old.getByLabel('晨重', { exact: false }).fill('72.1')
    const writer = await open(second)
    await writer.getByLabel('晨重', { exact: false }).fill('71.3')
    await writer.getByRole('button', { name: '保存记录' }).click()
    await expect(second.getByRole('main')).toContainText('71.3')
    await expect(page.getByText(/另一标签更新了当前档案/)).toBeAttached()
    await old.getByRole('button', { name: '保存记录' }).click()
    await expect(old).toBeVisible()
    await page.reload()
    await ready(page)
    await expect(page.getByRole('main')).toContainText('71.3')
    await expect(page.getByRole('main')).not.toContainText('72.1')
  } finally {
    await second.close()
  }
})

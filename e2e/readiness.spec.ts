import { test, expect, visit, ready, onPhone, noOverflow } from './fixture'
test.use(onPhone)

test('minor discomfort can change the session while severe pain pauses all training surfaces', async ({
  page,
}) => {
  await visit(page, 'recovery')
  const main = page.getByRole('main')
  const button = (name: string) => main.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  const reportShoulder = async (score: string) => {
    await button('记录关节').click()
    await dialog.getByLabel('肩部不适评分').fill(score)
    await noOverflow(page)
    await dialog.getByRole('button', { name: '保存记录' }).click()
    await expect(dialog).toHaveCount(0)
  }
  await expect(main).toContainText('可尝试进阶')
  await reportShoulder('2')
  await button('一键替换 4 个动作').click()
  const changed = main.getByText(/已替换为.*原有组记录已保留/)
  await expect(changed).toBeVisible()
  const first = (await changed.innerText()).replace('已替换为', '').split('、')[0]
  await button('查看训练记录').click()
  await expect(page).toHaveURL(/#\/workout/)
  await expect(main).toContainText(first)
  await visit(page, 'recovery')
  await reportShoulder('8')
  await expect(main).toContainText('暂停训练')
  await expect(main.getByRole('button', { name: /一键替换/ })).toHaveCount(0)
  await page.reload()
  await ready(page)
  for (const slug of ['dashboard', 'peak', 'workout', 'recovery']) {
    await visit(page, slug)
    await expect(main).toContainText('暂停训练')
    await expect(main).not.toContainText('可尝试进阶')
    await noOverflow(page)
  }
})

test('partial days do not overstate energy deficit and stage cardio edits are bidirectional', async ({
  page,
}) => {
  await visit(page, 'recovery')
  const main = page.getByRole('main')
  const button = (name: string) => main.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  await expect(main).toContainText('饮食还没记完，暂不估算缺口。')
  await button('补记饮食').click()
  await button('全天已记完').click()
  await visit(page, 'recovery')
  await expect(main).toContainText('正数表示缺口，负数表示盈余。')
  await expect(main.locator('dl').filter({ hasText: '净缺口' })).toContainText(/净缺口\s*\+?[\d,]+/)
  await visit(page, 'peak')
  await button('切至 11/15 查看记录').click()
  await button('编辑 11/15 实测').click()
  await dialog.getByLabel('有氧 (分钟)').fill('17')
  await dialog.getByRole('button', { name: '保存实测' }).click()
  await visit(page, 'recovery')
  await button('记录活动').click()
  await expect(dialog.getByLabel(/有氧时长/)).toHaveValue('17')
  await dialog.getByLabel(/有氧时长/).fill('24')
  await dialog.getByLabel(/当日步数/).fill('8573')
  await dialog.getByRole('button', { name: '保存记录' }).click()
  await expect(main).toContainText(/8,?573/)
  await visit(page, 'peak')
  await button('编辑 11/15 实测').click()
  await expect(dialog.getByLabel('有氧 (分钟)')).toHaveValue('24')
  await noOverflow(page)
})

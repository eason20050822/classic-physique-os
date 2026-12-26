import { test, expect, onPhone, visit, noOverflow, ready } from './fixture'
import type { Page } from '@playwright/test'
import type { Day, Person, Profile } from '../src/types'

test.use(onPhone)
const date = '2026-10-21'

async function loadProfile(page: Page, person: Partial<Person>, patch: Partial<Day> = {}) {
  const profile: Profile = {
    version: 1,
    person: {
      name: '边界复测',
      height: 188,
      weight: 85,
      age: 25,
      sex: '男',
      activity: 1.5,
      goal: '增肌',
      phase: '增肌',
      frequency: 3,
      years: 2,
      fatEstimated: false,
      start: date,
      show: '2027-02-09',
      league: 'pro',
      programId: 'full-body',
      ...person,
    },
    days: [{ date, weight: 85, meals: [], sets: [], ...patch }],
    programs: [],
    favorites: [],
  }
  await page.clock.setFixedTime(new Date('2026-10-21T13:00:00+08:00'))
  await visit(page, 'settings/backup')
  await page.getByLabel('选择 JSON 备份').setInputFiles({
    name: 'custom.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(profile)),
  })
  await page.getByRole('button', { name: '确认导入个人档案' }).click()
  await expect(page.getByRole('main')).toContainText('边界复测')
}

test('an out-of-range manual menu is a draft, cancellation is lossless and intake remains independent', async ({
  page,
}) => {
  await loadProfile(page, { maintenance: 6000 }, { dayType: '腿' })
  await visit(page, 'nutrition')
  const main = page.getByRole('main')
  const dialog = page.getByRole('dialog')
  const generate = main.getByRole('button', { name: '生成餐单 · 蛋奶豆腐' })
  const intake = main.locator('[aria-label^="已摄入 "]').first()
  const original = await intake.getAttribute('aria-label')
  await main.getByRole('button', { name: '6 餐', exact: true }).click()
  await generate.click()
  await expect(dialog).toContainText('这套餐单与目标有差距')
  await expect(dialog).toContainText('最大偏差')
  await dialog.getByRole('button', { name: '关闭' }).click()
  const table = main.getByRole('table', { name: '全天计划与目标差值' })
  await expect(table).toHaveCount(0)
  await generate.click()
  await dialog.getByRole('button', { name: '确认生成' }).click()
  await expect(table).toBeVisible()
  await expect(main).toContainText('计划与当前目标的最大偏差')
  await expect(intake).toHaveAttribute('aria-label', original!)
  await page.reload()
  await ready(page)
  await expect(main).toContainText('计划与当前目标的最大偏差')
  await expect(intake).toHaveAttribute('aria-label', original!)
  await noOverflow(page)
})
test('a personal five-meal day started by hand stays incomplete after logging only two meals', async ({
  page,
}) => {
  await loadProfile(page, {})
  const recordRice = async (meal: number, plan = false) => {
    await visit(page, 'nutrition/rice')
    const dialog = page.getByRole('dialog')
    if (plan) await dialog.getByRole('button', { name: '餐单计划', exact: true }).click()
    await dialog.getByLabel('干重份量 (g)').fill('30')
    await dialog.getByRole('combobox', { name: '餐次' }).selectOption(String(meal))
    await dialog.getByRole('button', { name: plan ? '加入计划' : '记入实吃', exact: true }).click()
    await expect(dialog).toHaveCount(0)
  }
  await recordRice(1, true)
  await recordRice(1)
  await recordRice(2)
  await visit(page, 'nutrition')
  const main = page.getByRole('main')
  await expect(main).toContainText('已记 2 餐')
  await main.getByRole('button', { name: '餐单', exact: true }).click()
  await expect(main).toContainText('还在记录，暂不计入周报')
  await main.getByRole('button', { name: '全天已记完' }).click()
  await expect(main).toContainText('全天实吃已计入周报')
  await noOverflow(page)
})
test('extreme derived tape values are identified and excluded from muscle priorities', async ({ page }) => {
  await loadProfile(
    page,
    {},
    { measurements: { waist: 84, shoulders: 128, chest: 108, arm: 42, thigh: 60, calf: 40 } },
  )
  await visit(page, 'physique')
  const main = page.getByRole('main')
  const dialog = page.getByRole('dialog')
  await main.getByRole('button', { name: '调整目标' }).first().click()
  await dialog.locator('[name="waist"]').fill('250')
  await expect(dialog).toContainText('暂不参与弱项排序')
  await dialog.getByRole('button', { name: '保存目标' }).click()
  await expect(main).toContainText('未用于排序')
  await expect(main).toContainText('暂无可确认的弱项')
  await noOverflow(page)
})
test('high glucose takes precedence over a permissive report range in every training view', async ({
  page,
}) => {
  await loadProfile(page, {}, { health: { glucose: 20 }, labRanges: { glucose: { high: 30 } } })
  const main = page.getByRole('main')
  for (const slug of ['dashboard', 'workout', 'coach', 'health']) {
    await visit(page, slug)
    await expect(main).toContainText(/高血糖风险|暂停训练|停止训练|立即联系医护/)
    await expect(main).not.toContainText('可尝试进阶')
    await noOverflow(page)
  }
})

import type { Page } from '@playwright/test'
import type { Profile } from '@/types'
import { expect, test, visit, ready, noOverflow, onPhone } from './fixture'

const date = '2027-01-04'
const alias = '青舟试练'
const at = (time: string) => new Date(date + 'T' + time + '+08:00')

async function openStarter(page: Page) {
  await visit(page)
  await page.getByRole('button', { name: '体验模式，切换个人档案' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: /新建个人档案/ }).click()
  await dialog.getByLabel('身高').fill('174')
  await dialog.getByLabel('体重').fill('72.5')
  await dialog.getByLabel('年龄').fill('26')
  await dialog.getByLabel('训练年限').fill('0')
  await dialog.getByLabel('每周能练几天').selectOption('3')
  await dialog.getByText(/称呼与热量设置/).click()
  await dialog.getByLabel('档案称呼').fill(alias)
  return dialog
}

async function activate(page: Page) {
  await page.getByRole('button', { name: '开始使用', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '选择日期 ' + date })).toBeVisible()
  await expect(page.getByRole('button', { name: '个人模式，切换体验档案' })).toBeVisible()
}

async function backup(page: Page) {
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出 JSON', exact: true }).click()
  const file = await pending
  const stream = await file.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream) chunks.push(chunk)
  const data: { mode: string; profile: Profile } = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  expect(data).toMatchObject({ format: 'forma-backup', mode: 'private', version: 1 })
  return { filename: file.suggestedFilename(), profile: data.profile }
}

test('北京时间清晨导出的个人备份与当日档案使用同一日期', async ({ page }) => {
  await page.clock.setFixedTime(at('06:30:00'))
  const draft = await openStarter(page)
  await draft.getByRole('button', { name: '生成我的计划' }).click()
  await activate(page)
  await page.getByRole('link', { name: '个人设置' }).click()
  const { profile, filename } = await backup(page)
  expect(profile.person).toMatchObject({ name: alias, start: date })
  expect(profile.days).toMatchObject([{ date, weight: 72.5, sets: [], meals: [] }])
  expect(filename).toBe('FORMA-private-' + date + '.json')
})

async function recordSet(page: Page) {
  const form = page.getByRole('form', { name: '高脚杯深蹲组次记录' })
  const weight = form.getByLabel('单只重量 kg', { exact: true })
  const submit = form.getByRole('button', { name: /记录第 1 组/ })
  await submit.click()
  await expect(form.getByRole('alert')).toContainText('单只重量请填')
  await expect(weight).toBeFocused()
  await expect(page.getByRole('timer')).toHaveCount(0)

  await weight.fill('12.5')
  await form.getByLabel('次数 次', { exact: true }).fill('9')
  await form.getByLabel('保留余力 RIR', { exact: true }).fill('2')
  await form.getByRole('button', { name: 'RPE' }).click()
  await expect(form.getByLabel('用力程度 RPE', { exact: true })).toHaveValue('8')
  await form.getByLabel('组间休息 秒', { exact: true }).fill('90')
  await form.getByRole('button', { name: '备注' }).click()
  await form.getByLabel(/本组备注/).fill('首组试练，脚掌踩稳')
  await submit.click()
  await expect(form.getByRole('button', { name: /记录第 2 组/ })).toBeVisible()
  const row = page.getByRole('listitem').filter({ hasText: '首组试练，脚掌踩稳' })
  await expect(row).toContainText('12.5 kg × 9 次')
  await expect(row).toContainText('RPE 8 · 休 90 秒')

  const rest = page.getByRole('region', { name: '组间休息计时器' })
  const clock = rest.getByRole('timer')
  await expect(rest.getByRole('status')).toHaveText('已记 · 休息')
  await expect(clock).toHaveText('01:30')
  await page.clock.setFixedTime(at('12:00:15'))
  await rest.getByRole('button', { name: '暂停计时' }).click()
  await expect(clock).toHaveText('01:15')
  await expect(rest.getByRole('status')).toHaveText('已暂停')
  await page.clock.setFixedTime(at('12:01:15'))
  await rest.getByRole('button', { name: '加时 30 秒' }).click()
  await expect(clock).toHaveText('01:45')
  await rest.getByRole('button', { name: '继续计时' }).click()
  await page.clock.setFixedTime(at('12:03:00'))
  await expect(rest.getByRole('status')).toHaveText('休息结束')
  await expect(clock).toHaveText('00:00')
  await rest.getByRole('button', { name: '知道了' }).click()
  await expect(rest).toHaveCount(0)
}

async function planAndEat(page: Page) {
  const main = page.getByRole('main')
  const waiting = main.getByRole('img', { name: /^已摄入 — 千卡，目标 \d+ 千卡，等待记录/ })
  await expect(waiting).toBeVisible()
  await main.getByRole('button', { name: '6 餐', exact: true }).click()
  await main.getByRole('button', { name: '生成餐单 · 鸡胸与米饭' }).click()
  await expect(main.getByRole('button', { name: /^确认第 \d 餐已吃$/ })).toHaveCount(6)
  await expect(waiting).toBeVisible()
  const table = main.getByRole('table', { name: '全天计划与目标差值' })
  const rows = table.getByRole('row').filter({ has: page.getByRole('rowheader') })
  await expect(rows).toHaveCount(4)
  for (const row of await rows.all()) {
    const [planned, target] = (await row.getByRole('cell').allTextContents()).map(Number)
    expect(target).toBeGreaterThan(0)
    expect(Math.abs(planned - target)).toBeLessThanOrEqual(0.03 * target)
  }
  const breakfast = main.getByRole('button', { name: /^第 1 餐 · 计划 \d+ kcal 蓝莓燕麦碗/ })
  await expect(breakfast).toBeVisible()
  const kcal = Number((await breakfast.innerText()).match(/计划 (\d+) kcal/)?.[1])
  expect(kcal).toBeGreaterThan(0)
  await main.getByRole('button', { name: '确认第 1 餐已吃' }).click()
  await expect(main.getByRole('img', { name: '已摄入 ' + kcal + ' 千卡' })).toBeVisible()
  await expect(main.getByRole('button', { name: '确认第 1 餐已吃' })).toHaveCount(0)
  await expect(main.getByRole('button', { name: /^确认第 \d 餐已吃$/ })).toHaveCount(5)
  await expect(main).toContainText('还在记录，暂不计入周报')
  return kcal
}

const note = '一号架，握柄中段'
async function findMovement(page: Page) {
  const main = page.getByRole('main')
  await main.getByRole('button', { name: '今日计划' }).click()
  await main.getByLabel('按力线筛选').selectOption('重力垂直')
  await main.getByRole('searchbox', { name: '搜索器械、动作或调法' }).fill('高脚杯深蹲')
  await expect(main.getByText('1 件器械', { exact: true })).toBeVisible()
  await main.getByRole('button', { name: /^哑铃 今日主用/ }).click()
  await expect(main.getByRole('heading', { name: '按身材调节' })).toBeVisible()
  await main.getByRole('button', { name: '收藏哑铃' }).click()
  await expect(main.getByRole('button', { name: '取消收藏哑铃' })).toHaveAttribute('aria-pressed', 'true')
  await main.getByRole('textbox', { name: '调档笔记' }).fill(note)
  await main.getByRole('button', { name: '保存笔记' }).click()
  await expect(main).toContainText('已保存在当前档案，跨日期可查看')
  await main.getByRole('searchbox', { name: '筛选关联动作' }).fill('高脚杯')
  await main.getByRole('button', { name: /高脚杯深蹲.*今日计划/ }).click()
  await expect(main.getByRole('heading', { name: '高脚杯深蹲', exact: true })).toBeVisible()
  await expect(main).toContainText('今日计划 · 2 组 × 8–10 次')
  await expect(main.getByRole('button', { name: /主器械 · 重力垂直.*哑铃/ })).toBeVisible()
  await main.getByRole('button', { name: '记录训练' }).click()
  await expect(main.getByRole('form', { name: '高脚杯深蹲组次记录' })).toBeVisible()
}

test('新手从图解建档到首练、实吃、器械回查、导出与切换档案', async ({ page }) => {
  await page.clock.setFixedTime(at('12:00:00'))
  const main = page.getByRole('main')
  const nav = page.getByRole('navigation', { name: '主导航' })
  const go = (name: string) => nav.getByRole('link', { name, exact: true }).click()
  const draft = await openStarter(page)
  await draft.getByRole('button', { name: '看图估算' }).click()
  await draft.getByRole('button', { name: '粗估 14–20%' }).click()
  await expect(draft.getByLabel('体脂估值')).toHaveValue('17')
  await draft.getByRole('button', { name: '生成我的计划' }).click()
  await expect(draft.getByRole('heading', { name: '隔日全身 · 3 天' })).toBeVisible()
  await expect(draft).toContainText('第 1 天 · 全身 A · 高脚杯深蹲')
  await activate(page)
  await expect(main).toContainText('已记录 0 / 12 组')
  await main.getByRole('button', { name: '训练记录', exact: true }).click()
  await test.step('无效输入不会记组，正式组支持暂停、加时与到时提醒', () => recordSet(page))

  await go('饮食管理')
  const kcal = await test.step('六餐计划只计入确认已吃的第一餐', () => planAndEat(page))
  await go('器械库')
  await test.step('按计划与力线检索器械，保存笔记并从关联动作回到训练', () => findMovement(page))
  await expect(main).toContainText('首组试练，脚掌踩稳')
  await expect(main).toContainText('RIR 2 · 休 90 秒')

  await page.getByRole('link', { name: '个人设置' }).click()
  await expect(main.getByRole('heading', { name: alias })).toBeVisible()
  const { profile } = await backup(page)
  expect(profile.person).toMatchObject({
    name: alias,
    start: date,
    height: 174,
    weight: 72.5,
    age: 26,
    years: 0,
    frequency: 3,
    bodyFat: 17,
    fatEstimated: true,
    programId: 'full-body',
  })
  expect(profile.favorites).toEqual(['dumbbell'])
  expect(profile.equipmentNotes).toEqual({ dumbbell: note })
  expect(profile.days).toHaveLength(1)
  const [today] = profile.days
  expect(today).toMatchObject({
    date,
    weight: 72.5,
    bodyFat: 17,
    mealCount: 6,
    sets: [
      {
        exerciseId: 'quad-09',
        kg: 12.5,
        reps: 9,
        rir: 2,
        rest: 90,
        warmup: false,
        note: '首组试练，脚掌踩稳',
      },
    ],
  })
  expect(new Set(today.menu?.map((item) => item.meal))).toEqual(new Set([1, 2, 3, 4, 5, 6]))
  expect(today.meals).toEqual(today.menu?.filter((item) => item.meal === 1))
  expect(today.meals.map((item) => item.foodId).sort()).toEqual(['almond', 'blueberry', 'oats', 'yogurt'])
  // Per 100 g, independently summed from the four catalogue entries for this recipe.
  const energy: Record<string, number> = { oats: 382.08, blueberry: 63.89, yogurt: 58.67, almond: 620.17 }
  const total = today.meals.reduce((sum, m) => sum + energy[m.foodId] * m.grams, 0)
  expect(today.meals.every((m) => !m.cooked && m.grams > 0)).toBe(true)
  expect(kcal).toBe(Math.round(total / 100))
  await main.getByRole('button', { name: '切换到体验模式' }).click()
  await expect(main.getByRole('heading', { name: '陆衡' })).toBeVisible()
  await expect(page.getByRole('button', { name: '选择日期 2026-10-21' })).toBeVisible()
  await go('训练总览')
  await expect(main.getByRole('img', { name: /已摄入 1,911 千卡/ })).toBeVisible()
  await page.getByRole('button', { name: '体验模式，切换个人档案' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /个人模式/ })
    .click()
  await expect(page.getByRole('button', { name: '选择日期 ' + date })).toBeVisible()
  await page.reload()
  await ready(page)
  await expect(main).toContainText('已记录 1 / 12 组')
  await expect(main.getByRole('img', { name: '已摄入 ' + kcal + ' 千卡' })).toBeVisible()
  await go('器械库')
  await main.getByRole('button', { name: '笔记 1', exact: true }).click()
  await main.getByRole('button', { name: /^哑铃.*今日主用/ }).click()
  const savedNote = main.getByRole('textbox', { name: '调档笔记' })
  await expect(savedNote).toHaveValue(note)
  await page.getByRole('button', { name: '后一天' }).click()
  await expect(page.getByRole('button', { name: '选择日期 2027-01-05' })).toBeVisible()
  await expect(savedNote).toHaveValue(note)
  await page.getByRole('button', { name: '个人模式，切换体验档案' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /体验模式/ })
    .click()
  await expect(main.getByRole('heading', { name: '哑铃', exact: true })).toBeVisible()
  await expect(savedNote).toHaveValue('')
  await expect(main.getByRole('button', { name: '收藏哑铃', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await page.getByRole('button', { name: '体验模式，切换个人档案' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /个人模式/ })
    .click()
  await expect(savedNote).toHaveValue(note)
  await expect(main.getByRole('button', { name: '取消收藏哑铃' })).toHaveAttribute('aria-pressed', 'true')
  await noOverflow(page)
})

test.describe('手机端个人计划', () => {
  test.use(onPhone)
  test('训练年限改变三练推荐，减少可练天数后实际周历跟随调整', async ({ page }) => {
    await page.clock.setFixedTime(at('09:00:00'))
    const draft = await openStarter(page)
    const years = draft.getByLabel('训练年限')
    const days = draft.getByLabel('每周能练几天')
    const preview = draft.getByRole('button', { name: '生成我的计划' })
    const back = draft.getByRole('button', { name: '修改', exact: true })
    await years.fill('27')
    await preview.tap()
    await expect(draft.getByRole('alert')).toHaveText('训练年限不能超过年龄。')
    await years.fill('0')
    await preview.tap()
    await expect(draft.getByRole('heading', { name: '隔日全身 · 3 天' })).toBeVisible()
    await back.tap()
    await years.fill('2')
    await preview.tap()
    await expect(draft.getByRole('heading', { name: '推拉腿 · 3 天' })).toBeVisible()
    await back.tap()
    await days.selectOption('2')
    await preview.tap()
    await expect(draft.getByRole('heading', { name: '精简全身 · 2 天' })).toBeVisible()
    await activate(page)
    const main = page.getByRole('main')
    await expect(main.getByRole('heading', { name: '全身 A · 腿推与划船' })).toBeVisible()
    await main.getByRole('button', { name: '我的计划' }).tap()
    const calendar = main.getByRole('group', { name: '循环日程' })
    await expect(calendar.getByRole('button')).toHaveCount(7)
    await expect(calendar.getByRole('button', { name: /，休息/ })).toHaveCount(5)
    await expect(calendar.getByRole('button', { name: /第 1 天，全身 A/ })).toHaveAttribute(
      'aria-current',
      'step',
    )
    await calendar.getByRole('button', { name: /第 4 天，全身 B/ }).tap()
    await expect(main.getByRole('heading', { name: '全身 B · 哑铃硬拉与下拉' })).toBeVisible()
    await noOverflow(page)
  })
})

test('训练中更新睡眠后暂停计时，动作和器械同步提醒，保留已完成组', async ({ page }) => {
  await page.clock.setFixedTime(at('17:00:00'))
  const draft = await openStarter(page)
  await draft.getByRole('button', { name: '生成我的计划' }).click()
  await activate(page)
  const main = page.getByRole('main')
  await main.getByRole('button', { name: '训练记录', exact: true }).click()
  const form = main.getByRole('form', { name: '高脚杯深蹲组次记录' })
  await form.getByLabel('单只重量 kg', { exact: true }).fill('10')
  await form.getByRole('button', { name: /记录第 1 组/ }).click()
  await expect(main.getByRole('timer')).toHaveText('02:30')

  await page.getByRole('button', { name: '快速记录' }).click()
  const quick = page.getByRole('dialog', { name: '快速记录' })
  await quick.getByLabel('昨晚睡眠').fill('3')
  await quick.getByRole('button', { name: '保存记录' }).click()
  await expect(main.getByRole('heading', { name: '暂停训练' })).toBeVisible()
  await expect(main.getByRole('timer')).toHaveCount(0)
  await expect(form.getByRole('checkbox', { name: '自动计时' })).toHaveCount(0)
  await expect(form.getByRole('button', { name: '补录已完成组' })).toBeVisible()
  await expect(main.getByRole('button', { name: '替换动作' })).toHaveCount(0)
  await expect(main).toContainText('10 kg × 8 次')
  await main.getByRole('button', { name: '查看高脚杯深蹲动作详情' }).click()
  await expect(main.getByRole('button', { name: '今天暂停训练，查看恢复' })).toBeVisible()
  await expect(main.getByRole('button', { name: '记录训练', exact: true })).toHaveCount(0)
  await main.getByRole('button', { name: /主器械 · 重力垂直.*哑铃/ }).click()
  await main.getByRole('button', { name: '今天暂停训练，查看恢复情况' }).click()
  await expect(page).toHaveURL(/#\/recovery$/)
  await page.getByRole('link', { name: '训练总览', exact: true }).click()
  await expect(main.getByRole('alert')).toContainText('暂停训练')
  await expect(main).toContainText('暂停 1 / 12 组')
  await expect(main.getByRole('button', { name: /继续训练|开始训练/ })).toHaveCount(0)
})

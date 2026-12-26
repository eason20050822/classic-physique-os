import type { Locator, Page } from '@playwright/test'
import { expect, noOverflow, onPhone, ready, test, visit } from './fixture'

test.use(onPhone)

const routes = [
  ['dashboard', '训练总览', '体重趋势', '总览'],
  ['workout', '训练记录', '肌群训练量', '训练'],
  ['programs', '训练计划', '古典肩背特化 · 5 天', '训练'],
  ['nutrition', '饮食管理', '实际摄入', '饮食'],
  ['coach', '教练周报', '两周变化', '更多'],
  ['physique', '形体追踪', '古典比例', '更多'],
  ['checkin', '形体对比', '变化一览', '更多'],
  ['recovery', '恢复监测', '关节热力图', '更多'],
  ['health', '健康指标', '指标趋势', '更多'],
  ['peak', '巅峰与造型', '碳水走势', '更多'],
  ['exercises', '动作库', '动作索引', '更多'],
  ['equipment', '器械库', '器械索引', '更多'],
  ['sources', '术语与依据', '常用术语', '更多'],
  ['settings', '个人设置', '数据与隐私', '更多'],
] as const

const shortcuts = (page: Page) => page.getByRole('navigation', { name: '快捷导航' })
const button = (root: Page | Locator, name: string | RegExp) =>
  root.getByRole('button', { name, exact: true })
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true })

async function capture(page: Page, name: string) {
  if (process.env.FORMA_MOBILE_CAPTURE) await page.screenshot({ path: test.info().outputPath(name + '.png') })
}

async function checkDialog(panel: Locator) {
  await expect(panel).toBeVisible()
  const bounds = await panel.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return {
      title: el.querySelector('h2')?.textContent,
      left: r.left,
      top: r.top,
      right: innerWidth - r.right,
      bottom: innerHeight - r.bottom,
      overflow: el.scrollWidth - el.clientWidth,
    }
  })
  expect
    .soft(Math.min(bounds.left, bounds.right, bounds.top, bounds.bottom), bounds.title)
    .toBeGreaterThanOrEqual(-1)
  expect
    .soft(bounds.overflow, bounds.title + ' should not require horizontal scrolling')
    .toBeLessThanOrEqual(1)
}

// A visible control can still be covered by another painted layer.
async function blockedControls(controls: Locator) {
  return controls.evaluateAll((nodes) =>
    nodes
      .filter((el) => {
        const r = el.getBoundingClientRect()
        return (
          r.width < 44 ||
          r.height < 44 ||
          r.left < 0 ||
          r.top < 0 ||
          r.right > innerWidth ||
          r.bottom > innerHeight + 1 ||
          !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        )
      })
      .map((el) => el.getAttribute('aria-label') ?? el.textContent),
  )
}

async function verifyBar(page: Page, label: string) {
  const bar = shortcuts(page)
  await expect(bar.locator('[aria-current="page"]')).toHaveText(label)
  await expect(bar).toHaveCSS('position', 'fixed')
  const controls = bar.getByRole('button').or(bar.getByRole('link'))
  await expect(controls).toHaveText(['总览', '训练', '记录', '饮食', '更多'])
  expect(
    await bar.evaluate((el) => Math.abs(innerHeight - el.getBoundingClientRect().bottom)),
  ).toBeLessThanOrEqual(1)
  expect(await blockedControls(controls), 'Five reachable touch targets').toEqual([])
}

test('more menu reaches 14 complete pages and leaves their last content above the fixed navigation', async ({
  page,
}) => {
  await visit(page)
  const touch = page.evaluate(
    () =>
      new Promise((resolve) => {
        document.addEventListener('touchstart', () => resolve(true), { once: true })
      }),
  )
  await expect(page.getByRole('navigation', { name: '主导航' })).toBeHidden()
  const menu = dialog(page, '全部功能')
  const main = page.getByRole('main')
  let previous = '训练总览'
  for (const [slug, title, section, tab] of routes) {
    await test.step(title, async () => {
      await button(shortcuts(page), '更多').tap()
      await checkDialog(menu)
      await expect(menu.getByRole('link')).toHaveCount(routes.length)
      await expect(menu.getByRole('link', { name: previous, exact: true })).toHaveAttribute(
        'aria-current',
        'page',
      )
      if (slug === 'dashboard') {
        expect(await touch).toBe(true)
        await capture(page, 'all')
      }
      await menu.getByRole('link', { name: title, exact: true }).tap()
      await expect(menu).toHaveCount(0)
      await expect(page).toHaveURL(new RegExp('#/' + slug + '$'))
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
      await expect(main.getByRole('heading', { name: section, exact: true })).toBeVisible()
      await ready(page)
      await expect(page.getByRole('heading', { level: 1 })).toBeInViewport()
      await noOverflow(page)
      await verifyBar(page, tab)
      await capture(page, slug)
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await verifyBar(page, tab)
      await capture(page, slug + '-end')
      const content = await main.boundingBox()
      const nav = await shortcuts(page).boundingBox()
      expect.soft(content!.y + content!.height, title).toBeLessThanOrEqual(nav!.y + 1)
      previous = title
    })
  }
  await button(shortcuts(page), '更多').tap()
  await expect(menu.getByRole('link', { name: '个人设置' })).toHaveAttribute('aria-current', 'page')
  await button(menu, '管理档案').tap()
  const account = dialog(page, '选择档案')
  await checkDialog(account)
  await button(account, '关闭').tap()
  await expect(page.locator('body')).not.toHaveCSS('overflow-y', 'hidden')
  await verifyBar(page, '更多')
})

test('a 90-character unbroken profile name fits the settings page and the account sheet', async ({
  page,
}) => {
  await visit(page, 'settings')
  const name = 'W'.repeat(90)
  await button(page, '编辑档案').tap()
  const edit = dialog(page, '编辑档案')
  await edit.getByLabel('档案称呼').fill(name)
  await checkDialog(edit)
  await button(edit, '保存档案').tap()
  await expect(page.getByRole('heading', { name })).toBeVisible()
  await noOverflow(page)
  await button(page, /体验模式，切换/).tap()
  const account = dialog(page, '选择档案')
  await expect(account.getByText(name, { exact: true })).toBeVisible()
  await capture(page, 'profile')
  await checkDialog(account)
  await button(account, '关闭').tap()
  await expect(account).toHaveCount(0)
})

test('the rest controls remain reachable beside feedback when reusing the previous set', async ({ page }) => {
  await visit(page, 'workout')
  const first = button(page, /记录第 1 组/)
  const reps = page.getByRole('spinbutton', { name: '次数 次' })
  await reps.fill('0')
  await first.tap()
  await expect(page.getByRole('alert')).toContainText('次数请填 1 至 500 次，仅限整数')
  await expect(reps).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByRole('timer')).toHaveCount(0)
  await reps.fill('8')
  await button(page, '次数增加 1 次').tap()
  await expect(reps).toHaveValue('9')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await first.tap()
  const timer = page.getByRole('region', { name: '组间休息计时器' })
  await button(timer, '暂停计时').tap()
  await expect(timer.getByRole('status')).toHaveText('已暂停')
  await expect(page.getByRole('listitem').filter({ has: button(page, '修改第 1 组') })).toContainText(
    '80 kg × 9 次',
  )
  await verifyBar(page, '训练')
  await capture(page, 'timer')
  await button(page, '次数增加 1 次').tap()
  await expect(reps).toHaveValue('10')
  await button(page, '复用上一组').tap()
  await expect(reps).toHaveValue('9')
  const toast = page.getByRole('status').filter({ hasText: '已填入这组数值' })
  await expect(toast).toBeVisible()
  const overlap = await toast.boundingBox()
  const dock = await timer.boundingBox()
  const bar = await shortcuts(page).boundingBox()
  expect(dock!.y + dock!.height).toBeLessThanOrEqual(bar!.y)
  expect
    .soft(await blockedControls(timer.getByRole('button')), 'Timer actions blocked by feedback')
    .toEqual([])
  await capture(page, 'toast')
  expect
    .soft(Math.min(overlap!.y + overlap!.height, dock!.y + dock!.height) - Math.max(overlap!.y, dock!.y))
    .toBeLessThanOrEqual(0)
  await button(toast, '收起提示').tap()
  const clock = timer.getByRole('timer')
  const [minutes, seconds] = (await clock.innerText()).split(':').map(Number)
  await button(timer, '加时 30 秒').tap()
  const [addedMinutes, addedSeconds] = (await clock.innerText()).split(':').map(Number)
  expect(addedMinutes * 60 + addedSeconds).toBe(minutes * 60 + seconds + 30)
  await button(timer, '继续计时').tap()
  await expect(timer.getByRole('status')).toHaveText('已记 · 休息')
  await button(timer, '跳过').tap()
  await expect(timer).toHaveCount(0)
  await noOverflow(page)
})

test('long plan and session names fit the schedule, workout, daily and settings views', async ({ page }) => {
  await visit(page, 'programs')
  const name = 'TRAIN'.repeat(18)
  const day = 'POWER'.repeat(18)
  await button(page, '复制并编辑').tap()
  const edit = dialog(page, '复制并编辑')
  await checkDialog(edit)
  await edit.getByLabel('计划名称').fill(name)
  await edit.getByLabel('日程名称').fill(day)
  const last = button(edit, /^编辑.+目标$/).last()
  await last.tap()
  const targets = dialog(page, '设置动作目标')
  await checkDialog(targets)
  await capture(page, 'targets')
  await button(targets, '取消').tap()
  await expect(targets).toHaveCount(0)
  await expect(edit.getByLabel('计划名称')).toHaveValue(name)
  await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden')
  await capture(page, 'sticky-editor')
  await button(edit, '保存计划').tap()
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  await noOverflow(page)
  await button(page, '启用计划').tap()
  const confirm = dialog(page, '启用计划')
  await button(confirm, /第 1 天/).tap()
  await checkDialog(confirm)
  await capture(page, 'confirm-plan')
  await button(confirm, '确认启用').tap()
  await expect(confirm).toHaveCount(0)
  await expect(page.getByRole('heading', { name: day, exact: true })).toBeVisible()
  await noOverflow(page)
  await shortcuts(page).getByRole('link', { name: '训练记录' }).tap()
  await expect(page.getByRole('heading', { name: day, exact: true })).toBeVisible()
  await ready(page)
  await noOverflow(page)
  await button(page, '切换训练日').tap()
  const picker = dialog(page, '选择训练日')
  await expect(picker.getByRole('heading', { name })).toBeVisible()
  await capture(page, 'day-selection')
  await checkDialog(picker)
  await button(picker, '关闭').tap()
  for (const [slug, title, text] of [
    ['dashboard', '训练总览', day],
    ['recovery', '恢复监测', day],
    ['settings', '个人设置', name],
  ]) {
    await visit(page, slug)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
    await expect(page.getByRole('main')).toContainText(text)
    await capture(page, slug + '-long')
    expect
      .soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), slug)
      .toBeLessThanOrEqual(1)
  }
  await button(page, '编辑档案').tap()
  const fields = dialog(page, '编辑档案')
  await fields.evaluate((el) => el.scrollTo(0, el.scrollHeight))
  await capture(page, 'edit-plan-name')
  await checkDialog(fields)
})

test('quick log rejects an out-of-range entry, saves a long note and follows water updates', async ({
  page,
}) => {
  await visit(page)
  const bar = shortcuts(page)
  const log = dialog(page, '快速记录')
  await button(bar, '快速记录').tap()
  await checkDialog(log)
  const weight = log.getByRole('spinbutton', { name: /晨重/ })
  const notes = log.getByRole('textbox', { name: /今日笔记/ })
  const note = 'CleanSet'.repeat(250)
  await notes.fill(note)
  await weight.fill('401')
  await button(log, '保存记录').tap()
  await expect(log).toBeVisible()
  expect(await weight.evaluate((el) => (el as HTMLInputElement).validity.rangeOverflow)).toBe(true)
  await expect(notes).toHaveValue(note)
  await weight.fill('87.7')
  await checkDialog(log)
  await capture(page, 'quick')
  await button(log, '保存记录').tap()
  await expect(log).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: '已更新 2026-10-21' })).toBeVisible()
  const trend = page.getByRole('slider', { name: /体重趋势/ })
  await expect(trend).toHaveAttribute('aria-valuetext', /10月21日.*晨重 87\.7 kg/)
  await bar.getByRole('link', { name: '饮食管理' }).tap()
  await button(page, '记录饮水 250 毫升').tap()
  await expect(page.getByRole('status').filter({ hasText: '累计 2.35 L' })).toBeVisible()
  await verifyBar(page, '饮食')
  await button(bar, '快速记录').tap()
  await expect(log.getByRole('spinbutton', { name: /全天饮水/ })).toHaveValue('2.35')
  await expect(weight).toHaveValue('87.7')
  await expect(notes).toHaveValue(note)
  await button(log, '关闭').tap()
  await bar.getByRole('link', { name: '训练总览' }).tap()
  await expect(trend).toHaveAttribute('aria-valuetext', /晨重 87\.7 kg/)
  await noOverflow(page)
})

test('touch selects a point on the weekly plot and changes dates inside a tall calendar', async ({
  page,
}) => {
  await visit(page)
  const chart = page.getByRole('slider', { name: /体重趋势/ })
  await button(page.getByRole('group', { name: '体重趋势周期' }), '7 天').tap()
  await expect(chart).toHaveAttribute('aria-valuemax', '7')
  await chart.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await chart.tap()
  await expect(chart).toHaveAttribute('aria-valuenow', '4')
  await expect(chart).toHaveAttribute('aria-valuetext', /10月18日.*晨重 88\.7 kg.*均重 88\.80 kg/)
  await expect(chart).toContainText('10月18日')
  await capture(page, 'trend')
  const date = button(page, /选择日期/)
  await date.tap()
  const calendar = dialog(page, '回放备赛日历')
  await checkDialog(calendar)
  await button(calendar, '查看第 16 周').tap()
  await expect(button(calendar, '查看第 16 周')).toHaveAttribute('aria-pressed', 'true')
  await calendar.evaluate((el) => el.scrollTo(0, el.scrollHeight))
  await expect(button(calendar, '关闭')).toBeInViewport()
  await capture(page, 'calendar')
  await button(calendar, '比赛日').tap()
  await expect(date).toHaveAttribute('aria-label', '选择日期 2026-11-22')
  await expect(page.getByRole('main')).toContainText('比赛日')
  await verifyBar(page, '总览')
  await noOverflow(page)
})

test('mobile search recovers from an empty match and opens the glossary by touch', async ({ page }) => {
  await visit(page)
  await button(page, '打开导航').tap()
  const menu = dialog(page, '全部功能')
  await button(menu, '专业版').tap()
  await expect(button(menu, '专业版')).toHaveAttribute('aria-pressed', 'true')
  await button(menu, '全站搜索').tap()
  const find = dialog(page, '全站搜索')
  await expect(menu).toHaveCount(0)
  const query = find.getByRole('searchbox', { name: '检索关键词' })
  await query.fill('Z'.repeat(90))
  await expect(find).toContainText('没找到相关内容')
  await checkDialog(find)
  await query.fill('')
  await button(find, 'RIR').tap()
  await checkDialog(find)
  await capture(page, 'search')
  await button(find, /^术语\s*RIR\s*一组结束后/).tap()
  await expect(page).toHaveURL(/#\/sources\/RIR$/)
  await expect(page.getByRole('main')).toContainText('一组结束后还能规范做几次')
  await expect(button(page, '切换至小白版')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await verifyBar(page, '更多')
  await noOverflow(page)
})

test('mobile exercise queue, previous and next select the right set editor and term', async ({ page }) => {
  await visit(page, 'workout')
  await expect(button(page, '上一个动作')).toBeDisabled()
  await button(page, '动作 1/6').tap()
  const picker = dialog(page, '动作清单')
  await checkDialog(picker)
  await expect(picker.getByRole('button', { pressed: true })).toContainText('正握高位下拉')
  await capture(page, 'queue')
  await button(picker, /器械托臂弯举/).tap()
  await expect(button(page, '下一个动作')).toBeDisabled()
  await expect(page.getByRole('form', { name: '器械托臂弯举组次记录' })).toBeVisible()
  await button(page, '上一个动作').tap()
  await expect(button(page, '动作 5/6')).toBeVisible()
  await expect(page.getByRole('form', { name: '反向蝴蝶机飞鸟组次记录' })).toBeVisible()
  await button(page, '下一个动作').tap()
  await expect(button(page, '动作 6/6')).toBeVisible()
  await page.getByText('RIR', { exact: true }).filter({ visible: true }).first().tap()
  const tip = page.getByRole('tooltip')
  await expect(tip).toContainText('一组结束后还能规范做几次')
  await capture(page, 'tooltip')
  await verifyBar(page, '训练')
  await tip.tap()
  await expect(tip).toHaveCount(0)
  await noOverflow(page)
})

test('the sticky report index leaves the selected heading visible above the shortcuts', async ({ page }) => {
  await visit(page, 'coach')
  const index = page.getByRole('navigation', { name: '周报目录' })
  for (const [link, title] of [
    ['趋势对照', '两周变化'],
    ['诊断依据', '诊断依据'],
    ['肌群训练量', '肌群训练量'],
    ['行动清单', '下周行动清单'],
  ]) {
    const entry = button(index, link)
    await entry.tap()
    await expect(entry).toHaveAttribute('aria-current', 'location')
    const titleEl = page.getByRole('heading', { name: title, exact: true })
    await expect(titleEl).toBeInViewport()
    const heading = await titleEl.boundingBox()
    const sticky = await index.boundingBox()
    const nav = await shortcuts(page).boundingBox()
    expect(heading!.y, title).toBeGreaterThanOrEqual(sticky!.y + sticky!.height)
    expect(heading!.y + heading!.height, title).toBeLessThanOrEqual(nav!.y)
  }
  await capture(page, 'report')
  await button(index, '回到战备摘要').tap()
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport()
  await noOverflow(page)
})

import { test, expect, visit, ready, noOverflow } from './fixture'
import type { Locator, Page } from '@playwright/test'

test.use({ viewport: { width: 1440, height: 900 } })

// Consecutive secondary destinations use the actual module switcher.
const routes = [
  ['dashboard', '训练总览', '体重趋势'],
  ['workout', '训练记录', '动作清单'],
  ['programs', '训练计划', '计划库', '训练记录'],
  ['nutrition', '饮食管理', '实际摄入'],
  ['coach', '教练周报', '两周变化'],
  ['physique', '形体追踪', '古典比例'],
  ['checkin', '形体对比', '变化一览', '形体追踪'],
  ['recovery', '恢复监测', '关节热力图'],
  ['health', '健康指标', '指标趋势', '恢复监测'],
  ['peak', '巅峰与造型', '碳水走势'],
  ['exercises', '动作库', '动作索引'],
  ['equipment', '器械库', '力线实验室'],
  ['sources', '术语与依据', '常用术语'],
  ['settings', '个人设置', '数据与隐私'],
] as const

// Measure text painted on flat backgrounds, including translucent layers and color-mix().
// Canvas resolves CSS colors to sRGB without relying on browser-specific serialization.
async function flatTextContrast(page: Page) {
  return page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    function paint(color: string) {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 1, 1)
    }
    function luminance() {
      const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, (c) => {
        const v = c / 255
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const low = []
    let measured = 0
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      const text = Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent)
        .join('')
        .trim()
      if (!text || !el.getClientRects().length || el.closest('svg,option,:disabled')) continue
      const layers = []
      for (let p: HTMLElement | null = el; p; p = p.parentElement) layers.push(getComputedStyle(p))
      const style = layers[0]
      if (
        style.visibility !== 'visible' ||
        layers.some((s) => s.backgroundImage !== 'none' || s.opacity !== '1')
      )
        continue
      ctx.clearRect(0, 0, 1, 1)
      for (const s of layers.reverse()) paint(s.backgroundColor)
      const bg = luminance()
      paint(style.color)
      const fg = luminance()
      const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)
      const large = parseFloat(style.fontSize) >= ((parseFloat(style.fontWeight) >= 700 ? 14 : 18) * 96) / 72
      measured++
      if (ratio < (large ? 3 : 4.5)) low.push({ text, ratio })
    }
    return { measured, low }
  })
}

test('desktop rail and module links open all 14 ready pages with readable text', async ({ page }, info) => {
  await visit(page)
  const rail = page
    .getByRole('complementary')
    .filter({ has: page.getByRole('navigation', { name: '主导航' }) })
  const main = page.getByRole('main')
  await expect(rail.getByRole('navigation', { name: '主导航' })).toBeVisible()
  for (const [slug, title, section, parent] of routes) {
    await test.step(title, async () => {
      const root = parent ? page.getByRole('navigation', { name: '模块切换' }) : rail
      const link = root.getByRole('link', { name: title, exact: true })
      await link.click()
      await expect(page).toHaveURL(new RegExp('#/' + slug + '$'))
      await expect(page).toHaveTitle(new RegExp(title + '.*FORMA'))
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
      await expect(link).toHaveAttribute('aria-current', 'page')
      await expect(rail.getByRole('link', { name: parent ?? title, exact: true })).toHaveAttribute(
        'aria-current',
        'page',
      )
      await expect(main.getByRole('heading', { name: section, exact: true })).toBeVisible()
      await ready(page)
      await expect(main).not.toContainText(/正在加载|NaN|Infinity|undefined/)
      await expect(main.getByRole('button', { name: '', exact: true })).toHaveCount(0)
      await expect(main.locator('button button,button a,a button')).toHaveCount(0)
      await noOverflow(page)
      const sidebar = await rail.boundingBox()
      const content = await main.boundingBox()
      expect(sidebar!.x + sidebar!.width).toBeLessThanOrEqual(content!.x)
      await page.locator('img:visible').evaluateAll(async (images) => {
        await Promise.all(images.map((image) => (image as HTMLImageElement).decode()))
      })
      const contrast = await flatTextContrast(page)
      expect(contrast.measured).toBeGreaterThan(0)
      expect.soft(contrast.low, title).toEqual([])
      if (process.env.FORMA_DESKTOP_CAPTURE)
        await page.screenshot({ path: info.outputPath(slug + '.png'), fullPage: true })
    })
  }
})

const trends = [
  ['dashboard', /^体重趋势/, 30, /9月22日.*90\.1 kg/, /10月21日.*88\.5 kg.*88\.63 kg/],
  ['coach', /^晨重趋势/, 14, /10月8日.*89\.40 kg/, /10月21日.*88\.50 kg/],
  ['physique', /^晨重趋势/, 30, /2026-09-22.*90\.1 kg/, /2026-10-21.*88\.5 kg.*88\.63 kg/],
  ['health', /^收缩压趋势/, 4, /2026-08-03.*121 mmHg/, /2026-10-19.*115 mmHg/],
  ['recovery', /^步数趋势/, 7, /10月15日.*11,251步/, /10月21日.*7,346步/],
  ['recovery', /^净缺口趋势/, 14, /10月8日.*572千卡/, /10月21日.*净缺口未记/],
] as const

test('six trend charts expose dates, units, endpoints and interactive readings', async ({ page }) => {
  for (const [slug, name, count, first, last] of trends) {
    await test.step(slug + ' ' + name, async () => {
      await visit(page, slug)
      await page.getByRole('heading', { level: 1 }).hover()
      const slider = page.getByRole('main').getByRole('slider', { name })
      await expect(slider).toBeVisible()
      await expect(slider).toHaveAttribute('aria-valuemax', String(count))
      await expect(slider.locator('svg[aria-label]').first()).toBeVisible()
      await slider.press('Home')
      await expect(slider).toBeFocused()
      await expect(slider).toHaveAttribute('aria-valuenow', '1')
      await expect(slider).toHaveAttribute('aria-valuetext', first)
      await slider.press('ArrowRight')
      await expect(slider).toHaveAttribute('aria-valuenow', '2')
      await expect(slider).not.toHaveAttribute('aria-valuetext', first)
      await slider.press('End')
      await expect(slider).toHaveAttribute('aria-valuenow', String(count))
      await expect(slider).toHaveAttribute('aria-valuetext', last)
      await slider.press('ArrowLeft')
      await expect(slider).toHaveAttribute('aria-valuenow', String(count - 1))
      await slider.press('End')
      await slider.hover()
      await expect(slider).not.toHaveAttribute('aria-valuenow', String(count))
      const cursor = Number(await slider.getAttribute('aria-valuenow'))
      expect(cursor).toBeGreaterThan(1)
      expect(cursor).toBeLessThan(count)
    })
  }
})

test('overview shows both charts above the fold and distinguishes missing days from zero', async ({
  page,
}) => {
  await visit(page)
  const main = page.getByRole('main')
  const trend = main.getByRole('slider', { name: /体重趋势/ })
  const ring = main.getByRole('img', { name: /已摄入 1,911 千卡.*蛋白质占 25%.*碳水占 52%.*脂肪占 23%/ })
  await expect(trend).toBeInViewport({ ratio: 1 })
  await expect(ring).toBeInViewport({ ratio: 1 })
  const left = await trend.boundingBox()
  const right = await ring.boundingBox()
  expect(left!.x + left!.width).toBeLessThan(right!.x)
  await expect(ring.locator('circle')).toHaveCount(3)
  await expect(trend.locator('svg[aria-label] path[stroke]')).toHaveCount(2)
  const period = main.getByRole('group', { name: '体重趋势周期' })
  await period.getByRole('button', { name: '7 天', exact: true }).click()
  await expect(trend).toHaveAttribute('aria-valuemax', '7')
  await trend.hover()
  await expect(trend).toHaveAttribute('aria-valuetext', /10月18日.*kg/)
  await expect(trend).toContainText('10月18日')
  await period.getByRole('button', { name: '16 周', exact: true }).click()
  await expect(trend).toHaveAttribute('aria-valuemax', '112')
  await trend.press('Home')
  await expect(trend).toHaveAttribute('aria-valuetext', /晨重 —.*均重 —.*记录 0 次/)
  await expect(trend).toContainText('近 7 天记录 0 次')
  await trend.press('End')
  await expect(trend).toContainText('88.63 kg')
  await page.getByRole('button', { name: /选择日期/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: '起点', exact: true }).click()
  await expect(trend).toHaveAttribute('aria-valuetext', /8月3日.*94\.6 kg.*记录 1 次/)
  await expect(trend.locator('path[stroke]')).toHaveCount(0)
  await noOverflow(page)
})

async function keyboardFocus(target: Locator) {
  await expect(target).toBeFocused()
  await expect(target).toBeInViewport()
  expect(
    await target.evaluate((el) => {
      const style = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      return (
        (style.outlineStyle !== 'none' || style.boxShadow !== 'none') &&
        el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      )
    }),
  ).toBe(true)
}

test('Tab reveals the skip link, moves into content and activates the primary action', async ({ page }) => {
  await visit(page)
  await page.keyboard.press('Tab')
  await keyboardFocus(page.getByRole('link', { name: '跳到正文' }))
  await page.keyboard.press('Enter')
  const main = page.getByRole('main')
  await expect(main).toBeFocused()
  await page.keyboard.press('Tab')
  await keyboardFocus(main.getByRole('button', { name: /赛季进度/ }))
  await page.keyboard.press('Tab')
  await keyboardFocus(main.getByRole('button', { name: '开始训练' }))
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/workout(?:\/|$)/)
  await expect(main.getByRole('heading', { name: '动作清单' })).toBeVisible()
})

test('Escape restores the opening control and scroll state in all four desktop dialogs', async ({ page }) => {
  await visit(page)
  const overflow = await page.locator('body').evaluate((el) => getComputedStyle(el).overflowY)
  for (const [name, title] of [
    [/全站搜索/, '全站搜索'],
    [/快速记录/, '快速记录'],
    [/选择日期/, '回放备赛日历'],
    [/切换档案/, '选择档案'],
  ] as const) {
    await test.step(title, async () => {
      const opener = page.getByRole('button', { name })
      await opener.press('Enter')
      const dialog = page.getByRole('dialog', { name: title })
      await expect(dialog).toBeVisible()
      await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden')
      if (title === '全站搜索') {
        const query = dialog.getByRole('searchbox', { name: '检索关键词' })
        await expect(query).toBeFocused()
        await query.fill('未收录动作__0')
        await expect(dialog).toContainText('没找到相关内容')
        await query.fill('')
      }
      await page.keyboard.press('Tab')
      await expect(dialog.locator(':focus')).toHaveCount(1)
      await page.keyboard.press('Shift+Tab')
      await expect(dialog.locator(':focus')).toHaveCount(1)
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      await expect(page.locator('body')).toHaveCSS('overflow-y', overflow)
      await expect.soft(opener, title).toBeFocused()
    })
  }
})

test('invalid quick entry keeps the field and keyboard correction updates the day chart', async ({
  page,
}) => {
  await visit(page)
  await page.getByRole('button', { name: '快速记录' }).press('Enter')
  const dialog = page.getByRole('dialog', { name: '快速记录' })
  const weight = dialog.getByRole('spinbutton', { name: /晨重/ })
  await weight.fill('0')
  await weight.press('Enter')
  await expect(dialog).toBeVisible()
  await expect(weight).toHaveValue('0')
  expect(await weight.evaluate((el) => el.matches(':invalid'))).toBe(true)
  await weight.fill('88.1')
  await weight.press('Enter')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('slider', { name: /体重趋势/ })).toHaveAttribute(
    'aria-valuetext',
    /10月21日.*晨重 88\.1 kg/,
  )
})

test('keyboard users can move from search through navigation links to a new page', async ({ page }) => {
  await visit(page)
  const nav = page.getByRole('navigation', { name: '主导航' })
  const search = page.getByRole('button', { name: /全站搜索/ })
  await search.focus()
  await page.keyboard.press('Shift+Tab')
  await keyboardFocus(page.getByRole('link', { name: 'FORMA 训练总览' }))
  await page.keyboard.press('Tab')
  await keyboardFocus(search)
  await page.keyboard.press('Tab')
  await keyboardFocus(nav.getByRole('link', { name: '训练总览', exact: true }))
  await page.keyboard.press('Tab')
  await keyboardFocus(nav.getByRole('link', { name: '训练记录', exact: true }))
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/workout$/)
  await expect(page.getByRole('main').getByRole('heading', { name: '动作清单' })).toBeVisible()
})

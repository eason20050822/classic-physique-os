import { test as base, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

// Every spec using this fixture fails on browser exceptions, warnings or HTTP failures
// for same-site assets, including a 404 accidentally served from the origin root.
export const test = base.extend<{ browserHealth: void }>({
  browserHealth: [
    async ({ page, baseURL }, use) => {
      const faults = new Set<string>()
      const origin = new URL(baseURL!).origin
      page.on('pageerror', (error) => faults.add(error.message))
      page.on('console', (m) => {
        if (m.type() === 'error' || m.type() === 'warning') faults.add(m.text())
      })
      page.on('response', (r) => {
        if (r.status() >= 400 && new URL(r.url()).origin === origin) faults.add(r.status() + ' ' + r.url())
      })
      await use()
      expect([...faults], 'Console, page and asset errors').toEqual([])
    },
    { auto: true },
  ],
})
export { expect }

export async function visit(page: Page, slug = 'dashboard') {
  const response = await page.goto('./#/' + slug, { waitUntil: 'domcontentloaded' })
  if (response) expect(response.status()).toBe(200)
  await ready(page)
}
export async function ready(page: Page) {
  await expect(page.locator('#main-content > :not(.wait-view)').first()).toBeAttached()
  await expect(page.locator('main')).not.toContainText('页面载入中断')
  await page.evaluate(() => document.fonts.ready)
}
export async function noOverflow(page: Page) {
  const sizes = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
  expect(sizes[0]).toBeLessThanOrEqual(sizes[1] + 1)
}
// Firefox supports the touch viewport, but not the mobile meta viewport emulation option.
export const onPhone = {
  viewport: { width: 375, height: 812 },
  isMobile: async ({ browserName }, provide) => {
    await provide(browserName !== 'firefox')
  },
  hasTouch: true,
} satisfies Parameters<typeof test.use>[0]

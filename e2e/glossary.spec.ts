import { expect, noOverflow, onPhone, test, visit } from './fixture'
import type { Page } from '@playwright/test'

test.use(onPhone)
async function checkHint(page: Page, word: string) {
  const hint = page.getByRole('tooltip')
  await expect(hint).toBeVisible()
  await expect(hint.locator('strong')).toHaveText(word)
  await expect(hint.locator('p')).toHaveText(/.{12}/)
  const bounds = await hint.boundingBox()
  const viewport = page.viewportSize()!
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.y).toBeGreaterThanOrEqual(0)
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width + 1)
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height + 1)
}
test('touch explanations stay inside a short screen and clear with a rotation', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 320 })
  await visit(page, 'workout')
  const word = page.locator('main [data-word="e1RM"]:visible').first()
  await word.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await word.tap()
  await checkHint(page, 'e1RM')
  await page.setViewportSize(onPhone.viewport)
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await noOverflow(page)
})
test('the glossary works inside the topmost phone dialog and Escape closes the definition first', async ({
  page,
}) => {
  const term = '出成率'
  await visit(page, 'nutrition/rice')
  const dialog = page.getByRole('dialog').last()
  const word = dialog.locator('[data-word="' + term + '"]:visible').first()
  await word.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await word.tap()
  await checkHint(page, term)
  await expect(dialog.getByRole('tooltip')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await noOverflow(page)
})

test('a tap in exercise instructions explains the anatomical term and keeps the current exercise', async ({
  page,
}) => {
  await visit(page, 'exercises/lat-01')
  const word = page.locator('main [data-word="肩胛骨"]:visible').first()
  await word.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await word.tap()
  await checkHint(page, '肩胛骨')
  await page.getByRole('tooltip').tap()
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await expect(page).toHaveURL(/#\/exercises\/lat-01$/)
  await noOverflow(page)
})

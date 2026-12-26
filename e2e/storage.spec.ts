import type { Page } from '@playwright/test'
import type { Mode, Profile } from '../src/types'
import { test, expect, visit, ready, noOverflow, onPhone } from './fixture'

// Independent v1 fixture. A synthetic 1 × 1 PNG and an offline tile exercise both photo encodings.
const png =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
const profile: Profile = {
  version: 1,
  person: {
    name: '迁移样本甲',
    age: 27,
    height: 174,
    weight: 72.4,
    years: 3,
    frequency: 3,
    activity: 1.5,
    sex: '女',
    fatEstimated: false,
    phase: '增肌',
    goal: '增肌',
    start: '2026-10-20',
    show: '2027-02-08',
    league: 'npc',
    programId: 'cycle-alpha',
  },
  programs: [
    {
      id: 'cycle-alpha',
      name: '短循环甲',
      description: '两天一循环',
      days: [
        {
          name: '拉',
          type: '拉',
          items: [{ exerciseId: 'lat-01', sets: 3, minReps: 6, maxReps: 9, rir: 2, rest: 90 }],
        },
        { name: '休', type: '休息', items: [] },
      ],
    },
  ],
  schedule: [
    { date: '2026-10-20', programId: 'full-body', startIndex: 0 },
    { date: '2026-10-21', programId: 'cycle-alpha', startIndex: 0 },
  ],
  favorites: ['rice', 'bench', 'lat-01'],
  equipmentNotes: { bench: '坐垫第 2 档' },
  days: [
    { date: '2026-10-20', weight: 72.4, sets: [], meals: [], health: { notes: '样本甲' } },
    {
      date: '2026-10-21',
      recovery: { steps: 8065 },
      notes: '甲的笔记',
      sets: [{ id: 'set-aa', exerciseId: 'lat-01', kg: 34, reps: 7, rir: 2, warmup: false, rest: 90 }],
      meals: [{ id: 'meal-aa', foodId: 'rice', grams: 132.5, cooked: true, yieldFactor: 2.5, meal: 1 }],
      checkIn: {
        photos: { 正面: png, 侧面: 'demo-2-1' },
        notes: '保留这条文字',
        fullness: 3,
        dryness: 2,
        separation: 3,
        pump: 4,
      },
    },
  ],
}
const compact = structuredClone(profile)
compact.days[1].checkIn!.photos = {}

async function upload(page: Page, body: string | Buffer, name = '迁移.json') {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: '导入 JSON', exact: true }).click()
  await (await chooser).setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(body) })
}

async function download(page: Page, button = '导出 JSON 备份', mode: Mode = 'private') {
  const waiting = page.waitForEvent('download')
  await page.getByRole('button', { name: button, exact: true }).click()
  const file = await waiting
  const chunks: Buffer[] = []
  for await (const chunk of await file.createReadStream()) chunks.push(Buffer.from(chunk))
  const buffer = Buffer.concat(chunks)
  const data = JSON.parse(buffer.toString('utf8'))
  expect(data).toMatchObject({ format: 'forma-backup', version: 1, mode, savedAt: expect.any(String) })
  expect(new Date(data.savedAt).toISOString()).toBe(data.savedAt)
  expect(file.suggestedFilename()).toBe('FORMA-' + mode + '-' + data.savedAt.slice(0, 10) + '.json')
  return { buffer, name: file.suggestedFilename(), profile: data.profile as Profile }
}

const preview = (page: Page) => page.getByRole('dialog', { name: '导入前确认' })
const confirmImport = (page: Page) => preview(page).getByRole('button', { name: '确认导入个人档案' })

async function openBackups(page: Page) {
  await page.clock.setFixedTime(new Date('2026-10-21T04:00:00Z'))
  await visit(page, 'settings/backup')
}

async function start(page: Page, initial = profile) {
  await openBackups(page)
  await upload(page, JSON.stringify(initial))
  await expect(preview(page)).toContainText('导入后将创建个人档案')
  await confirmImport(page).click()
  await expect(page.getByRole('heading', { name: initial.person.name })).toBeVisible()
  await expect(preview(page)).toHaveCount(0)
}

async function reload(page: Page) {
  await page.reload()
  await ready(page)
}

async function decide(page: Page, button: string, warning: string, accept: boolean) {
  let prompt = ''
  page.once('dialog', (d) => {
    prompt = d.message()
    return accept ? d.accept() : d.dismiss()
  })
  await page.getByRole('button', { name: button, exact: true }).click()
  expect(prompt).toContain(warning)
}

async function switchTo(page: Page, mode: Mode) {
  const selector = page.getByRole('button', { name: /模式，切换/ })
  await selector.click()
  await page
    .getByRole('dialog', { name: '选择档案' })
    .getByRole('button', {
      name: mode === 'demo' ? /^体验模式/ : /^个人模式/,
      pressed: false,
    })
    .click()
  await expect(selector).toHaveAccessibleName(mode === 'demo' ? /^体验模式/ : /^个人模式/)
}

async function updateSteps(page: Page, steps: number) {
  await page.getByRole('button', { name: '快速记录', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '快速记录' })
  await dialog.getByLabel('当日步数').fill(String(steps))
  await dialog.getByRole('button', { name: '保存记录' }).click()
  await expect(dialog).toHaveCount(0)
}

test.describe('phone backup and migration', () => {
  test.use(onPhone)
  test('a BOM-prefixed raw v1 file becomes a portable archive and restores after a confirmed erase', async ({
    page,
  }) => {
    await openBackups(page)
    const legacy = structuredClone(profile)
    legacy.days.reverse()
    legacy.schedule!.reverse()
    legacy.favorites.push('rice')
    await upload(page, '\uFEFF' + JSON.stringify(legacy))
    await expect(preview(page)).toContainText('迁移.json')
    await expect(preview(page)).toContainText('2 天 · 1 套自定计划 · 2 张照片或图号')
    await noOverflow(page)
    await confirmImport(page).click()
    await expect(page.getByRole('main')).toContainText('个人模式 · 2 天记录')
    const original = await download(page)
    expect(original.profile).toEqual(profile)
    await decide(page, '清空个人档案', '不可撤销', false)
    await expect(page.getByRole('heading', { name: profile.person.name })).toBeVisible()
    await decide(page, '清空个人档案', '不可撤销', true)
    await expect(page.getByRole('button', { name: '清空个人档案' })).toHaveCount(0)
    await reload(page)
    await expect(page.getByRole('main')).toContainText('体验模式')
    await expect(page.getByRole('button', { name: '导出个人档案' })).toHaveCount(0)
    await upload(page, original.buffer, original.name)
    await expect(preview(page)).toContainText(original.name)
    await expect(preview(page)).toContainText('导入后将创建个人档案')
    await confirmImport(page).click()
    await expect(page.getByRole('heading', { name: profile.person.name })).toBeVisible()
    await reload(page)
    expect((await download(page)).profile).toEqual(profile)
    await noOverflow(page)
  })
})

test('a demo backup warns before replacement, offers the correct preflight export and honors cancellation', async ({
  page,
}) => {
  await start(page)
  await switchTo(page, 'demo')
  const demo = await download(page, '导出 JSON 备份', 'demo')
  expect(demo.profile.person.name).not.toBe(profile.person.name)
  await upload(page, demo.buffer, demo.name)
  await expect(preview(page)).toContainText('这是模拟档案的备份')
  await expect(preview(page)).toContainText('替换本机个人档案和照片')
  expect((await download(page, '先备份当前数据')).profile).toEqual(profile)
  await decide(page, '确认导入个人档案', '覆盖现有个人档案及本机照片', false)
  await expect(preview(page)).toBeVisible()
  await preview(page).getByRole('button', { name: '关闭' }).click()
  await reload(page)
  expect((await download(page, '导出个人档案')).profile).toEqual(profile)
  expect((await download(page, '导出 JSON 备份', 'demo')).profile).toEqual(demo.profile)
})

test('same-date edits survive reload independently and demo reset leaves the private history intact', async ({
  page,
}) => {
  await start(page)
  await updateSteps(page, 9191)
  const saved = structuredClone(profile)
  saved.days[1].recovery!.steps = 9191
  await switchTo(page, 'demo')
  const demo = await download(page, '导出 JSON 备份', 'demo')
  await updateSteps(page, 7171)
  await reload(page)
  const edited = await download(page, '导出 JSON 备份', 'demo')
  expect(edited.profile.days.find((d) => d.date === '2026-10-21')?.recovery?.steps).toBe(7171)
  expect((await download(page, '导出个人档案')).profile).toEqual(saved)
  await switchTo(page, 'private')
  await reload(page)
  expect((await download(page)).profile).toEqual(saved)
  await decide(page, '重置体验档案', '个人记录会保留', true)
  await switchTo(page, 'demo')
  await reload(page)
  expect((await download(page, '导出 JSON 备份', 'demo')).profile).toEqual(demo.profile)
  expect((await download(page, '导出个人档案')).profile).toEqual(saved)
})

test('both JSON exports on the backup page respect the photo opt-out and preserve the original', async ({
  page,
}) => {
  await start(page)
  const include = page.getByRole('checkbox', { name: '含形体照片或体验图编号' })
  await expect(include).toBeChecked()
  await include.uncheck()
  expect((await download(page)).profile).toEqual(compact)
  expect((await download(page, '导出 JSON')).profile).toEqual(compact)
  await reload(page)
  await expect(include).not.toBeChecked()
  await switchTo(page, 'demo')
  expect((await download(page, '导出个人档案')).profile).toEqual(compact)
  await upload(page, JSON.stringify(profile))
  await expect(preview(page)).toContainText('当前备份选项不含照片')
  expect((await download(page, '先备份当前数据')).profile).toEqual(compact)
  await preview(page).getByRole('button', { name: '关闭' }).click()
  await switchTo(page, 'private')
  await include.check()
  expect((await download(page)).profile).toEqual(profile)
})

test('an impossible training age cannot bypass the onboarding rule through import', async ({ page }) => {
  await start(page)
  const invalid = structuredClone(profile)
  invalid.person = { ...invalid.person, name: '无效样本', age: 18, years: 19 }
  await upload(page, JSON.stringify(invalid))
  const alert = page.getByRole('main').getByRole('alert')
  await expect(alert.or(preview(page))).toBeVisible()
  await expect(preview(page)).toHaveCount(0)
  await expect(alert).toContainText(/训练年限|years/)
  await reload(page)
  expect((await download(page)).profile).toEqual(profile)
})

test('malformed, incompatible and inconsistent files never get an overwrite prompt or change saved data', async ({
  page,
}) => {
  await start(page)
  const failed = page.getByRole('main').getByRole('alert')
  const [first, second] = profile.days
  const files: [string, string, unknown][] = [
    ['truncated', 'JSON 无法解析', '{"version":1,"person":'],
    [
      'future version',
      'version',
      { format: 'forma-backup', version: 2, mode: 'private', savedAt: '2026-10-21T01:00:00Z', profile },
    ],
    ['invalid date', 'days.0.date', { ...profile, days: [{ ...first, date: '2026-02-29' }] }],
    ['duplicate date', '同一日期有重复记录', { ...profile, days: [first, first] }],
    [
      'invalid photo',
      'photos.正面',
      {
        ...profile,
        days: [{ ...second, checkIn: { ...second.checkIn, photos: { 正面: png.replace('png', 'jpeg') } } }],
      },
    ],
    [
      'missing food',
      '找不到食材 missing-food',
      { ...profile, days: [{ ...second, meals: [{ ...second.meals[0], foodId: 'missing-food' }] }] },
    ],
    [
      'unavailable exercise',
      '找不到动作 missing-lift',
      { ...profile, days: [{ ...second, sets: [{ ...second.sets[0], exerciseId: 'missing-lift' }] }] },
    ],
    [
      'bad schedule',
      '历史排课失效',
      { ...profile, schedule: [{ date: first.date, programId: 'cycle-alpha', startIndex: 2 }] },
    ],
  ]
  for (const [reason, message, body] of files) {
    await test.step(reason, async () => {
      await upload(page, typeof body === 'string' ? body : JSON.stringify(body))
      await expect(failed).toContainText(message)
      await expect(preview(page)).toHaveCount(0)
      await expect(page.getByRole('heading', { name: profile.person.name })).toBeVisible()
    })
  }
  await reload(page)
  expect((await download(page)).profile).toEqual(profile)
})

// Trigger browser storage failures only for this isolated origin's private archive.
// IndexedDB itself stays real, so the tests can catch unreferenced photo copies.
async function limitStorage(page: Page, fault: 'photo-quota' | 'pointer-quota' | 'both-unavailable') {
  await page.addInitScript((fault) => {
    const namespace = 'forma.' + location.pathname.replace(/index\.html$/, '') + '.'
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (
        this === localStorage &&
        key === namespace + 'v1.private' &&
        (fault === 'pointer-quota' || value.includes('data:image/png;base64,'))
      )
        throw new DOMException('Simulated quota', 'QuotaExceededError')
      return set.call(this, key, value)
    }
    if (fault === 'both-unavailable') {
      const open = IDBFactory.prototype.open
      IDBFactory.prototype.open = function (name, version) {
        if (name === namespace + 'archives') throw new DOMException('Archive unavailable', 'SecurityError')
        return open.call(this, name, version)
      }
    }
  }, fault)
}

const stored = (page: Page) =>
  page.evaluate(() =>
    localStorage.getItem('forma.' + location.pathname.replace(/index\.html$/, '') + '.v1.private'),
  )

const archiveKeys = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<IDBValidKey[]>((resolve, reject) => {
        const db = indexedDB.open('forma.' + location.pathname.replace(/index\.html$/, '') + '.archives')
        db.onerror = () => reject(db.error)
        db.onsuccess = () => {
          const tx = db.result.transaction('profiles')
          const keys = tx.objectStore('profiles').getAllKeys()
          tx.onabort = () => reject(tx.error)
          tx.oncomplete = () => resolve(keys.result)
          db.result.close()
        }
      }),
  )

test('photo quota promotes real data to IndexedDB, then a compact restore and erase each reclaim the photo copy', async ({
  page,
}) => {
  await limitStorage(page, 'photo-quota')
  await start(page)
  await expect.poll(() => stored(page)).toMatch(/^idb:private-/)
  const pointer = await stored(page)
  expect(await archiveKeys(page)).toEqual([pointer])
  await reload(page)
  const full = await download(page)
  expect(full.profile).toEqual(profile)
  await page.getByRole('checkbox', { name: '含形体照片或体验图编号' }).uncheck()
  const light = await download(page)
  expect(light.profile).toEqual(compact)
  await upload(page, light.buffer, light.name)
  await expect(preview(page)).toContainText('0 张照片或图号')
  await decide(page, '确认导入个人档案', '覆盖现有个人档案及本机照片', true)
  await expect(preview(page)).toHaveCount(0)
  expect(await archiveKeys(page)).toEqual([])
  expect(JSON.parse((await stored(page))!)).toEqual(compact)
  await reload(page)
  expect((await download(page)).profile).toEqual(compact)
  await upload(page, full.buffer, full.name)
  await decide(page, '确认导入个人档案', '覆盖现有个人档案及本机照片', true)
  await expect(preview(page)).toHaveCount(0)
  expect(await stored(page)).toMatch(/^idb:private-/)
  expect(await archiveKeys(page)).toEqual([await stored(page)])
  await decide(page, '清空个人档案', '不可撤销', true)
  await expect(page.getByRole('button', { name: '清空个人档案' })).toHaveCount(0)
  expect(await stored(page)).toBeNull()
  expect(await archiveKeys(page)).toEqual([])
  await reload(page)
  await expect(page.getByRole('main')).toContainText('体验模式')
  await expect(page.getByRole('button', { name: '导出个人档案' })).toHaveCount(0)
})

for (const fault of ['pointer-quota', 'both-unavailable'] as const) {
  test(
    'a failed write allows an emergency export and retains the last saved profile on reload (' + fault + ')',
    async ({ page }) => {
      await start(page, compact)
      const before = await stored(page)
      await limitStorage(page, fault)
      await reload(page)
      await upload(page, JSON.stringify(profile))
      await decide(page, '确认导入个人档案', '覆盖现有个人档案及本机照片', true)
      await expect(preview(page)).toHaveCount(0)
      const warning = page.getByRole('main').getByRole('alert')
      await expect(warning).toContainText('保存失败')
      await expect(warning).toContainText('请立即导出 JSON')
      const rescue = await download(page, '导出当前档案')
      expect(rescue.profile).toEqual(profile)
      expect(await stored(page)).toBe(before)
      if (fault === 'pointer-quota') expect(await archiveKeys(page)).toEqual([])
      await reload(page)
      await expect(warning).toHaveCount(0)
      expect((await download(page)).profile).toEqual(compact)
    },
  )
}

test('an incomplete IndexedDB schema quarantines its pointer without blocking app startup or allowing overwrite', async ({
  page,
}) => {
  await openBackups(page)
  const pointer = 'idb:private-incomplete'
  await page.evaluate(
    (pointer) =>
      new Promise<void>((resolve, reject) => {
        const namespace = 'forma.' + location.pathname.replace(/index\.html$/, '') + '.'
        localStorage.setItem(namespace + 'v1.private', pointer)
        const open = indexedDB.open(namespace + 'archives', 1)
        open.onupgradeneeded = () => open.result.createObjectStore('legacy')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          open.result.close()
          resolve()
        }
      }),
    pointer,
  )
  await reload(page)
  const main = page.getByRole('main')
  await expect(main).toContainText('个人档案无法读取，已阻止覆盖')
  await expect(main).toContainText('体验模式')
  await main.getByRole('button', { name: '导出个人原始数据' }).click()
  await expect(page.getByRole('alert').filter({ hasText: '原始记录暂不可读' })).toBeVisible()
  await upload(page, JSON.stringify(profile))
  await confirmImport(page).click()
  await expect(main).toContainText('备份未能写入')
  expect(await stored(page)).toBe(pointer)
})

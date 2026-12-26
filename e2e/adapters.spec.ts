import { test, expect, visit, ready } from './fixture'
import type { Page, WebSocketRoute } from '@playwright/test'
import type { Profile } from '../src/types'
// WebKit may dispatch intercepted requests through a registered worker outside
// Playwright routing. Keep these mocked providers isolated from the network.
// The real worker and its offline fallback are verified in pwa.spec.ts.
async function isolateMock(page: Page) {
  if (page.context().browser()?.browserType().name() !== 'webkit') return
  await page.addInitScript(() => {
    Reflect.deleteProperty(Navigator.prototype, 'serviceWorker')
  })
}
const id = '10000000-0000-4000-8000-000000000004'
const email = 'test@device.invalid'
const project = 'https://forma-fixture.supabase.co'
const person = {
  name: '本机记录',
  height: 178,
  weight: 75,
  age: 28,
  sex: '男',
  activity: 1.5,
  goal: '增肌',
  phase: '增肌',
  frequency: 3,
  years: 1,
  fatEstimated: false,
  start: '2026-01-01',
  show: '2026-04-22',
  league: 'pro',
  programId: 'full-body',
}
const data = {
  version: 1,
  person,
  programs: [],
  favorites: [],
  days: [
    {
      date: person.start,
      weight: 75,
      sets: [],
      meals: [],
      checkIn: {
        photos: { 正面: 'demo-1-1' },
        notes: '首次',
        fullness: 4,
        dryness: 3,
        separation: 3,
        pump: 3,
      },
    },
  ],
}
const mockKey = 'sb_publishable_' + 'a'.repeat(28)
const allHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, content-type, apikey, x-client-info, x-supabase-api-version, prefer, accept-profile, content-profile, accept, range',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Content-Type': 'application/json',
}
type EventRoute = { socket: WebSocketRoute; ref: string; topic: string }
function database() {
  let profile: Profile | undefined
  let revision = 0
  const channels = new Map<Page, EventRoute>()
  const paths = new Set<string>()
  function emit() {
    for (const { socket, ref, topic } of channels.values())
      socket.send(
        JSON.stringify([
          ref,
          null,
          topic,
          'postgres_changes',
          {
            ids: [23],
            data: {
              schema: 'public',
              table: 'forma_revisions',
              type: 'UPDATE',
              commit_timestamp: new Date().toISOString(),
              columns: [
                { name: 'owner_id', type: 'uuid' },
                { name: 'revision', type: 'int8' },
              ],
              record: { owner_id: id, revision },
              old_record: { owner_id: id },
              errors: null,
            },
          },
        ]),
      )
  }
  async function mock(page: Page) {
    await isolateMock(page)
    page.on('dialog', (d) => d.accept())
    await page.route(project + '/**', async (route) => {
      const req = route.request()
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: allHeaders })
      const url = new URL(req.url())
      const path = url.pathname
      paths.add(path)
      const user = {
        id,
        email,
        role: 'authenticated',
        aud: 'authenticated',
        app_metadata: {},
        user_metadata: {},
        created_at: new Date().toISOString(),
      }
      const send = (value: unknown) =>
        route.fulfill({ status: 200, headers: allHeaders, body: JSON.stringify(value) })
      if (path === '/auth/v1/otp') return send({})
      if (path === '/auth/v1/verify')
        return send({
          access_token: 'test-session-only',
          refresh_token: 'test-refresh-only',
          token_type: 'bearer',
          expires_in: 3600,
          user,
        })
      if (path === '/auth/v1/user') return send(user)
      if (path === '/auth/v1/logout') return send({})
      if (path === '/rest/v1/forma_profiles') {
        expect(url.searchParams.get('owner_id')).toBe('eq.' + id)
        return send(
          url.searchParams.get('select')?.includes('payload')
            ? { revision, payload: profile }
            : revision
              ? [{ revision }]
              : [],
        )
      }
      if (path === '/rest/v1/rpc/forma_save') {
        const body = req.postDataJSON()
        if (body.expected !== revision) return send(0)
        profile = body.next_profile
        revision++
        await send(revision)
        emit()
        return
      }
      return route.fulfill({ status: 404, headers: allHeaders, body: '{}' })
    })
    await page.routeWebSocket('wss://forma-fixture.supabase.co/**', (socket) => {
      socket.onMessage((raw) => {
        const [join, ref, topic, event, payload] = JSON.parse(String(raw))
        if (event === 'phx_join') channels.set(page, { socket, ref: join, topic })
        if (event === 'phx_leave') channels.delete(page)
        const response =
          event === 'phx_join'
            ? {
                postgres_changes: payload.config.postgres_changes.map((f: Record<string, string>) => ({
                  ...f,
                  id: 23,
                })),
              }
            : {}
        socket.send(JSON.stringify([join, ref, topic, 'phx_reply', { status: 'ok', response }]))
      })
      socket.onClose(() => {
        if (channels.get(page)?.socket === socket) channels.delete(page)
      })
    })
  }
  return {
    mock,
    paths,
    emit,
    channels,
    getProfile: () => profile,
    getRevision: () => revision,
    remoteEdit: () => {
      revision++
      if (profile) profile.person.name = '另一端的新称呼'
      emit()
    },
  }
}
async function login(page: Page) {
  await visit(page, 'settings/cloud')
  const setup = page.getByText('首次设置说明', { exact: true })
  await setup.click()
  const guide = page.locator('details').filter({ has: setup })
  await expect(guide).toContainText('Confirm sign up')
  await expect(guide).toContainText('Magic link or OTP')
  await expect(guide).toContainText('{{ .Token }}')
  await expect(guide).toContainText('团队成员')
  await setup.click()
  await page.getByLabel('项目网址').fill(project)
  await page.getByLabel('Publishable 公钥').fill(mockKey)
  await page.getByLabel('登录邮箱').fill(email)
  await page.getByRole('button', { name: '发送邮箱验证码' }).click()
  await page.getByLabel('邮件验证码').fill('12345678')
  await page.getByRole('button', { name: '验证并登录' }).click()
  await expect(page.getByText('已登录，请选择首次同步方向')).toBeVisible()
}
test('two independent devices synchronize only opted-in fields with mocked Supabase REST and Realtime', async ({
  page,
  browser,
  baseURL,
}) => {
  const db = database()
  await db.mock(page)
  await visit(page, 'settings/backup')
  await page.getByLabel('选择 JSON 备份').setInputFiles({
    name: 'local.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  })
  await page.getByRole('button', { name: '确认导入个人档案' }).click()
  await expect(page.getByRole('main')).toContainText('本机记录')
  await login(page)
  await page.getByRole('button', { name: '上传本机档案' }).click()
  await expect(page.getByText('已同步 · 版本 1')).toBeVisible()
  expect(db.getProfile()?.days[0].checkIn?.photos).toEqual({})
  expect(db.getProfile()?.days[0].checkIn?.notes).toBe('首次')
  await expect.poll(() => db.channels.size).toBe(1)
  const phone = await browser.newPage({
    baseURL,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    viewport: { width: 375, height: 812 },
    isMobile: browser.browserType().name() !== 'firefox',
    hasTouch: true,
  })
  const errors: string[] = []
  phone.on('pageerror', (e) => errors.push(e.message))
  phone.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) errors.push(m.text())
  })
  try {
    await db.mock(phone)
    await login(phone)
    await phone.getByRole('button', { name: '下载云端档案' }).click()
    await expect(phone.getByRole('main')).toContainText('本机记录')
    await expect.poll(() => db.channels.size).toBe(2)
    await phone.getByRole('button', { name: '快速记录' }).click()
    await phone.getByLabel('当日步数').fill('9123')
    await phone.getByRole('button', { name: '保存记录' }).click()
    await expect.poll(db.getRevision).toBe(2)
    await expect(page.getByText('已同步 · 版本 2')).toBeVisible()
    await page.getByRole('button', { name: '快速记录' }).click()
    await expect(page.getByLabel('当日步数')).toHaveValue('9123')
    await page.keyboard.press('Escape')
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: '导出 JSON', exact: true }).click()
    const backup = await download
    const stream = await backup.createReadStream()
    const parts: Buffer[] = []
    for await (const part of stream) parts.push(part)
    const result = JSON.parse(Buffer.concat(parts).toString())
    expect(result.profile.days[0].checkIn.photos).toEqual({ 正面: 'demo-1-1' })
    expect(JSON.stringify(result)).not.toContain(mockKey)
    // Create a real local change during the debounce window, then simulate an external write.
    await phone.getByRole('button', { name: '快速记录' }).click()
    await phone.getByLabel('当日步数').fill('9876')
    await phone.getByRole('button', { name: '保存记录' }).click()
    db.remoteEdit()
    await expect(phone.getByRole('main')).toContainText('已暂停自动覆盖')
    await expect(page.getByRole('main')).toContainText('另一端的新称呼')
    await phone.getByRole('button', { name: '下载云端档案' }).click()
    await expect(phone.getByRole('main')).toContainText('另一端的新称呼')
    await phone.getByRole('button', { name: '断开连接' }).click()
    await expect(phone.getByRole('main')).toContainText('仅本机保存')
    await page.reload()
    await ready(page)
    await expect(page.getByText('已同步 · 版本 3')).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await phone.close()
  }
})

test('chat requires explicit send and previews allow-listed data without saving the relay passcode', async ({
  page,
}) => {
  const calls: Record<string, unknown>[] = []
  await isolateMock(page)
  await page.route('https://relay.invalid/**', async (route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: allHeaders })
    calls.push(req.postDataJSON())
    return route.fulfill({ headers: allHeaders, body: JSON.stringify({ text: '按表完成今天的训练。' }) })
  })
  await visit(page, 'settings')
  await page.getByRole('button', { name: '进阶教练对话' }).first().click()
  const dialog = page.getByRole('dialog')
  const secret = 'Z'.repeat(40)
  await dialog.getByLabel('中转地址').fill('https://relay.invalid/coach')
  await dialog.getByLabel('中转访问码').fill(secret)
  await dialog.getByRole('button', { name: '进入对话' }).click()
  expect(calls).toHaveLength(0)
  await dialog.getByLabel('我的问题').fill('为什么要保留余力？')
  await dialog.getByRole('button', { name: '发送问题', exact: true }).click()
  await expect(dialog).toContainText('按表完成今天的训练。')
  expect(calls[0]).not.toHaveProperty('summary')
  await dialog.getByRole('checkbox').check()
  await dialog.getByLabel('我的问题').fill('我今天练得怎么样？')
  await dialog.getByRole('button', { name: '发送问题和摘要' }).click()
  await expect.poll(() => calls.length).toBe(2)
  expect(calls[1]).toMatchObject({ summary: { readiness: 90 } })
  expect(JSON.stringify(calls)).not.toContain('陆衡')
  expect(JSON.stringify(calls)).not.toContain('checkIn')
  await dialog.getByRole('button', { name: '关闭' }).click()
  const stored = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))
  expect(stored).not.toContain(secret)
  expect(stored).not.toContain('我今天练得怎么样')
})

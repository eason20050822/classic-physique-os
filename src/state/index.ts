import { useSyncExternalStore } from 'react'
import { demoDate } from '@/data/registry'
import { assess } from '@/lib/brain'
import { phaseAt } from '@/lib/stage'
import { getDay, today } from '@/lib/time'
import { isoDate, routes } from '@/types'
import type { AppState, Day, Library, Mode, Phase, Profile, Route, Tone } from '@/types'
import { pref, readLocal, remember, saveLocal, storageKey, validProfile } from './persistence'
export { exportBackup, parseBackup, validProfile } from './persistence'
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
let state: AppState
let example: Profile
let personal: Profile | undefined
let original: Profile
let pending = Promise.resolve(true)
const unsaved = new Set<Mode>()
const stale = new Set<Mode>()
const unreadable = new Set<Mode>()
export const blockedProfiles = () => Array.from(unreadable)
export function checkCurrent(mode: Mode) {
  if (unreadable.has(mode)) throw new Error('原始档案无法读取，已阻止覆盖。请先从页面顶部导出原始数据。')
  if (stale.has(mode))
    throw new Error('另一标签已更新' + (mode === 'demo' ? '体验' : '个人') + '档案。先刷新，再继续编辑。')
}
function markDirty() {
  const owner = pref('bound')
  if (owner && pref('reconnect') === 'yes') remember('linked.' + owner + '.dirty', '1')
}
let currentRevision = 0
const privateListeners = new Set<(p: Profile) => void>()
export const privateChanges = (fn: (p: Profile) => void) => {
  privateListeners.add(fn)
  return () => {
    privateListeners.delete(fn)
  }
}
export const getPrivate = () => personal
export const getState = () => state
export function useApp() {
  return useSyncExternalStore(subscribe, getState)
}
function publish(update: Partial<AppState>) {
  state = { ...state, ...update }
  listeners.forEach((fn) => fn())
}
export function notify(message: string, tone: Tone = 'green') {
  window.dispatchEvent(new CustomEvent('forma-toast', { detail: { message, tone } }))
}
export function openOnboarding() {
  if (unreadable.has('private')) {
    window.scrollTo({ top: 0, behavior: 'instant' })
    notify('请先处理页面顶部的个人档案提醒。', 'red')
    return
  }
  window.dispatchEvent(new Event('forma-onboard'))
}
function routeFromLocation() {
  const [slug, key] = location.hash.replace(/^#\/?/, '').split('/')
  const route = routes.find((r) => r === slug) ?? 'dashboard'
  let param: string
  try {
    param = decodeURIComponent(key ?? '').slice(0, 128)
  } catch {
    param = ''
  }
  return { route, param }
}
export function navigate(route: Route, param = '') {
  const next = '#/' + route + (param ? '/' + encodeURIComponent(param) : '')
  if (location.hash === next) publish({ route, param })
  else location.hash = next
  window.scrollTo({ top: 0, behavior: 'instant' })
}
export function setPro(value: boolean) {
  remember('pro', value ? '1' : '0')
  publish({ pro: value })
}
export function setDate(date: string) {
  if (!isoDate.safeParse(date).success) return false
  if (state.mode === 'demo') remember('demoDate', date)
  const { profile, lib } = state
  publish({ date, day: getDay(profile, date), brain: assess(profile, date, lib) })
  return true
}
function persist(mode: Mode, p?: Profile) {
  const task = pending
    .then(() => saveLocal(mode, p))
    .then(() => {
      unsaved.delete(mode)
      if (!unsaved.size && state.storageError.startsWith('保存失败')) publish({ storageError: '' })
      return true
    })
    .catch(() => {
      unsaved.add(mode)
      publish({ storageError: '保存失败，本次更改仅保留在此标签。请立即导出 JSON 并检查可用存储。' })
      return false
    })
  pending = task
  return task
}
export const flushStorage = async () => {
  await pending
  return !unsaved.has('private')
}
function setActive(mode: Mode, p: Profile, date: string) {
  publish({
    profile: p,
    mode,
    date,
    day: getDay(p, date),
    brain: assess(p, date, state.lib),
    hasPrivate: !!personal,
    revision: ++currentRevision,
  })
}
function savedDate() {
  const d = pref('demoDate')
  return d && isoDate.safeParse(d).success ? d : demoDate
}
export function setMode(mode: Mode) {
  if (stale.has(mode)) {
    notify('请先刷新，避免丢失另一标签中的新记录。', 'gold')
    return
  }
  if (mode === 'private' && !personal) {
    openOnboarding()
    return
  }
  const d = mode === 'private' ? today() : savedDate()
  remember('mode', mode)
  setActive(mode, mode === 'private' ? personal! : example, d)
}
export function replacePrivate(profile: Profile, source: 'local' | 'cloud' = 'local', activate = true) {
  checkCurrent('private')
  const p = validProfile(profile, state.lib)
  personal = p
  if (source === 'local') markDirty()
  const stored = persist('private', p)
  if (activate) setMode('private')
  else if (state.mode === 'private') setActive('private', p, state.date)
  else publish({ hasPrivate: true })
  if (source === 'local') privateListeners.forEach((fn) => fn(p))
  return stored
}
export async function clearPrivate() {
  if (stale.size) {
    notify('另一标签更新了档案，请刷新后再清理。', 'gold')
    return false
  }
  if (pref('url')) await (await import('./cloud')).disconnect()
  const success = await persist('private')
  if (success) {
    personal = undefined
    setMode('demo')
  }
  return success
}
export function resetDemo(confirmedUnreadable = false) {
  if (unreadable.has('demo') && !confirmedUnreadable) {
    notify('请先处理页面顶部的体验档案提醒。', 'red')
    return Promise.resolve(false)
  }
  if (stale.has('demo')) {
    notify('另一标签更新了体验档案，请刷新后再还原。', 'gold')
    return Promise.resolve(false)
  }
  example = structuredClone(original)
  remember('demoDate', demoDate)
  if (state.mode === 'demo') setActive('demo', example, demoDate)
  return persist('demo')
}
export function editProfile(update: (draft: Profile) => void) {
  try {
    checkCurrent(state.mode)
    const draft = structuredClone(state.profile)
    update(draft)
    const profile = validProfile(draft, state.lib)
    if (state.mode === 'demo') example = profile
    else personal = profile
    const mode = state.mode
    setActive(mode, profile, state.date)
    if (mode === 'private') markDirty()
    void persist(mode, profile)
    if (mode === 'private') privateListeners.forEach((fn) => fn(profile))
    return true
  } catch (e) {
    notify(e instanceof Error ? e.message : '保存失败，请检查数值', 'red')
    return false
  }
}
export function editDay(update: (draft: Day) => void, date = state.date) {
  if (!isoDate.safeParse(date).success) return false
  return editProfile((profile) => {
    const day = getDay(profile, date)
    const water = day.water,
      minutes = day.recovery?.minutes,
      peakWater = day.peak?.water,
      peakMinutes = day.peak?.cardio
    update(day)
    if (!day.meals.length) delete day.foodComplete
    if (day.peak) {
      if (day.water !== water) day.peak.water = day.water
      else if (day.peak.water !== peakWater) day.water = day.peak.water
      if (day.recovery?.minutes !== minutes) day.peak.cardio = day.recovery?.minutes
      else if (day.peak.cardio !== peakMinutes) day.recovery = { ...day.recovery, minutes: day.peak.cardio }
    }
    if (!profile.days.includes(day)) profile.days.push(day)
  })
}
export function patchDay(patch: Partial<Omit<Day, 'date'>>, date = state.date) {
  return editDay((day) => {
    const next = { ...patch }
    if (patch.recovery)
      next.recovery = {
        ...day.recovery,
        ...patch.recovery,
        ...(patch.recovery.pain ? { pain: { ...day.recovery?.pain, ...patch.recovery.pain } } : {}),
      }
    if (patch.health) next.health = { ...day.health, ...patch.health }
    if (patch.measurements) next.measurements = { ...day.measurements, ...patch.measurements }
    if (patch.peak) next.peak = { ...day.peak, ...patch.peak }
    Object.assign(day, next)
  }, date)
}
export function applyPhase(p: Profile, date: string, phase: Phase) {
  for (const prev of p.days) if (prev.date < date && !prev.phase) prev.phase = phaseAt(p, prev.date)
  p.person.phase = phase
  const day = p.days.find((d) => d.date === date)
  if (day) day.phase = phase
  else p.days.push({ ...getDay(p, date), phase })
}
export function setPhase(phase: Phase) {
  return editProfile((p) => applyPhase(p, state.date, phase))
}
export async function discardUnreadable(mode: Mode) {
  if (!unreadable.has(mode) || stale.has(mode)) return false
  const ok = mode === 'private' ? await clearPrivate() : await resetDemo(true)
  if (ok) {
    unreadable.delete(mode)
    publish({})
  }
  return ok
}
export async function initialize(lib: Library, demo: Profile) {
  stale.clear()
  unreadable.clear()
  original = validProfile(demo, lib)
  let storageError = ''
  example = original
  const read = async (mode: Mode) => {
    try {
      return await readLocal(mode, lib)
    } catch {
      // Quarantine only an actual saved record. Browsers with storage disabled
      // must still allow a temporary session and an explicit JSON download.
      try {
        if (localStorage.getItem(storageKey(mode)) !== null) unreadable.add(mode)
      } catch {
        storageError = '浏览器存储不可用。记录可能只保留在本页，请及时导出。'
      }
    }
  }
  example = (await read('demo')) ?? original
  personal = await read('private')
  const mode = pref('mode') === 'private' && personal ? 'private' : 'demo'
  const profile = mode === 'private' ? personal! : example
  const date = mode === 'demo' ? savedDate() : today()
  state = {
    ...routeFromLocation(),
    mode,
    date,
    profile,
    day: getDay(profile, date),
    brain: assess(profile, date, lib),
    lib,
    pro: pref('pro') === '1',
    hasPrivate: !!personal,
    revision: 0,
    storageError,
  }
  window.addEventListener('hashchange', () => {
    publish(routeFromLocation())
    window.scrollTo({ top: 0, behavior: 'instant' })
  })
  window.addEventListener('storage', (e) => {
    for (const mode of ['demo', 'private'] as const) {
      if (e.key !== null && e.key !== storageKey(mode)) continue
      stale.add(mode)
      const name = stale.size > 1 ? '两个' : mode === state.mode ? '当前' : mode === 'demo' ? '体验' : '个人'
      publish({ storageError: '另一标签更新了' + name + '档案。请刷新以读取最新版，再继续编辑。' })
    }
  })
}

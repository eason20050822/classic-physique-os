import { BackupSchema, ProfileSchema } from '@/types'
import type { Library, Mode, Profile } from '@/types'
import { today } from '@/lib/time'
import { sessionFor } from '@/lib/training'
export const namespace =
  'forma.' + (typeof location === 'undefined' ? '/' : location.pathname.replace(/index\.html$/, '')) + '.'
export const storageKey = (mode: Mode) => namespace + 'v1.' + mode
const prefix = 'idb:'
const dbName = namespace + 'archives'
function archive<T>(key: string, command: 'get' | 'put' | 'delete', value?: string) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open(dbName, 1)
    let abandoned = false
    open.onupgradeneeded = () => {
      if (abandoned) return open.transaction?.abort()
      try {
        open.result.createObjectStore('profiles')
      } catch (error) {
        open.transaction?.abort()
        reject(error)
      }
    }
    open.onerror = () => reject(open.error)
    open.onblocked = () => {
      abandoned = true
      reject(new Error('请关闭其他 FORMA 标签后重试'))
    }
    open.onsuccess = () => {
      const db = open.result
      // A blocked request can still open after the caller has already given up.
      if (abandoned) return db.close()
      db.onversionchange = () => db.close()
      try {
        const tx = db.transaction('profiles', command === 'get' ? 'readonly' : 'readwrite')
        const store = tx.objectStore('profiles')
        const request =
          command === 'put'
            ? store.put(value, key)
            : command === 'delete'
              ? store.delete(key)
              : store.get(key)
        tx.oncomplete = () => {
          db.close()
          resolve(request.result)
        }
        tx.onabort = () => {
          db.close()
          reject(tx.error ?? new Error('本地存储事务中断'))
        }
      } catch (error) {
        // A damaged or incompatible database may lack the expected object store.
        db.close()
        reject(error)
      }
    }
  })
}
export function validProfile(input: unknown, lib: Library) {
  const result = ProfileSchema.safeParse(input)
  if (!result.success) {
    const error = result.error.issues[0]
    throw new Error('格式不符 · ' + error.path.join('.') + ' · ' + error.message)
  }
  const p = result.data
  const programs = [...lib.programs, ...p.programs]
  const plans = new Set(programs.map((v) => v.id))
  if (plans.size !== programs.length || !plans.has(p.person.programId)) throw new Error('训练模板缺失或重名')
  if (p.schedule) {
    p.schedule.sort((a, b) => a.date.localeCompare(b.date))
    for (const [i, entry] of p.schedule.entries()) {
      const plan = programs.find((x) => x.id === entry.programId)
      if (!plan || entry.startIndex >= plan.days.length) throw new Error('历史排课失效 ' + entry.date)
      if (i && entry.date === p.schedule[i - 1].date) throw new Error('同一天重复启用训练模板')
    }
  }
  const check = (id: string) => {
    if (!Object.hasOwn(lib.exercise, id)) throw new Error('找不到动作 ' + id)
  }
  for (const plan of p.programs) for (const d of plan.days) for (const item of d.items) check(item.exerciseId)
  for (const key of Object.keys(p.equipmentNotes ?? {}))
    if (!Object.hasOwn(lib.machine, key)) throw new Error('找不到器械 ' + key)
  p.favorites = [...new Set(p.favorites)]
  for (const fav of p.favorites)
    if (
      !Object.hasOwn(lib.exercise, fav) &&
      !Object.hasOwn(lib.machine, fav) &&
      !Object.hasOwn(lib.food, fav)
    )
      throw new Error('无效收藏 ' + fav)
  for (const d of p.days) {
    const scheduled = p.schedule?.findLast((block) => block.date <= d.date)?.programId
    const target = programs.find((item) => item.id === (d.programId ?? scheduled ?? p.person.programId))
    if (d.sessionIndex !== undefined && target && d.sessionIndex >= target.days.length)
      throw new Error('计划日索引越界 ' + d.date)
    if (d.programId && !plans.has(d.programId)) throw new Error('找不到日期对应的训练计划 ' + d.date)
    for (const item of d.sets) check(item.exerciseId)
    for (const [from, to] of Object.entries(d.substitutions ?? {})) {
      check(from)
      check(to)
    }
    if (d.substitutions && Object.keys(d.substitutions).length) {
      const { plan, sessionIndex } = sessionFor(p, d.date, lib)
      const ids = plan.days[sessionIndex].items.map((item) => item.exerciseId)
      const chosen = ids.map((id) => d.substitutions?.[id] ?? id)
      if (Object.keys(d.substitutions).some((id) => !ids.includes(id)) || new Set(chosen).size !== ids.length)
        throw new Error('替换动作与当天计划冲突 ' + d.date)
    }
    for (const entry of [...d.meals, ...(d.menu ?? [])])
      if (!Object.hasOwn(lib.food, entry.foodId)) throw new Error('找不到食材 ' + entry.foodId)
  }
  p.days.sort((a, b) => a.date.localeCompare(b.date))
  return p
}
export function backupJSON(profile: Profile, mode?: Mode) {
  return JSON.stringify({
    format: 'forma-backup',
    mode,
    version: 1,
    savedAt: new Date().toISOString(),
    profile,
  })
}
export function parseBackup(raw: string, lib: Library) {
  const data: unknown = JSON.parse(raw.replace(/^\uFEFF/, ''))
  if (data && typeof data === 'object' && 'format' in data) {
    const parsed = BackupSchema.safeParse(data)
    if (!parsed.success)
      throw new Error('请使用完整的 FORMA v1 备份，错误位置 ' + parsed.error.issues[0].path.join('.'))
    return validProfile(parsed.data.profile, lib)
  }
  return validProfile(data, lib)
}
export function pref(key: string) {
  try {
    return localStorage.getItem(namespace + key)
  } catch {
    return null
  }
}
export function remember(key: string, value: string) {
  try {
    localStorage.setItem(namespace + key, value)
    return true
  } catch {
    return false
  }
}
async function readRaw(mode: Mode) {
  const entry = localStorage.getItem(storageKey(mode))
  if (entry === null) return
  if (!entry.startsWith(prefix)) return entry
  if (!entry.startsWith(prefix + mode + '-')) throw new Error('本地档案位置异常')
  const data = await archive<string>(entry, 'get')
  if (typeof data !== 'string') throw new Error('离线照片档案不可读')
  return data
}
export async function readLocal(mode: Mode, lib: Library) {
  const data = await readRaw(mode)
  return data === undefined ? undefined : validProfile(JSON.parse(data), lib)
}
export async function exportOriginal(mode: Mode) {
  const data = await readRaw(mode)
  if (data === undefined) throw new Error('未找到档案')
  saveJSON(data, 'original-' + mode)
}
export async function saveLocal(mode: Mode, profile?: Profile) {
  const key = storageKey(mode),
    prior = localStorage.getItem(key)
  if (!profile) localStorage.removeItem(key)
  else {
    const value = JSON.stringify(profile)
    try {
      localStorage.setItem(key, value)
    } catch {
      const dest = prefix + mode + '-' + crypto.randomUUID()
      await archive(dest, 'put', value)
      try {
        localStorage.setItem(key, dest)
      } catch (err) {
        await archive(dest, 'delete')
        throw err
      }
    }
  }
  if (prior?.startsWith(prefix + mode + '-')) {
    try {
      await archive(prior, 'delete')
    } catch (e) {
      if (!profile) localStorage.setItem(key, prior)
      throw e
    }
  }
}
export function exportBackup(profile: Profile, mode: Mode) {
  saveJSON(backupJSON(profile, mode), mode)
}
function saveJSON(content: string, label: string) {
  const a = document.createElement('a')
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
  a.href = url
  a.download = 'FORMA-' + label + '-' + today() + '.json'
  document.body.append(a)
  try {
    a.click()
  } finally {
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
}

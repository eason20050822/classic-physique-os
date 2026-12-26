import { createClient } from '@supabase/supabase-js'
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import type { Profile } from '@/types'
import {
  checkCurrent,
  flushStorage,
  getPrivate,
  getState,
  privateChanges,
  replacePrivate,
  validProfile,
} from './index'
import { cloudPayload, withDevicePhotos } from './photos'
import { namespace, pref, remember } from './persistence'

type SyncStatus = 'off' | 'login' | 'ready' | 'syncing' | 'live' | 'conflict' | 'error'
type Cloud = {
  status: SyncStatus
  email: string
  message: string
  revision: number
  signedIn: boolean
  linked: boolean
  busy: boolean
}
let cloud: Cloud = {
  status: 'off',
  email: '',
  message: '仅本机保存',
  revision: 0,
  signedIn: false,
  linked: false,
  busy: false,
}
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export const useCloud = () => useSyncExternalStore(subscribe, () => cloud)
function set(patch: Partial<Cloud>) {
  cloud = { ...cloud, ...patch }
  listeners.forEach((fn) => fn())
}
let client: SupabaseClient | undefined,
  channel: RealtimeChannel | undefined,
  owner = '',
  generation = 0,
  dirty = false,
  remoteRevision = 0
let timer: number | undefined
const mark = () => 'linked.' + owner
function verifyConfig(url: string, key: string) {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url))
    throw new Error('填写项目 HTTPS 地址，如 https://项目编号.supabase.co')
  if (key.startsWith('sb_publishable_') && key.length > 20) return
  try {
    const payload = JSON.parse(atob(key.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')))
    if (payload.role === 'anon') return
  } catch {
    /* An incomplete public key is rejected below. */
  }
  throw new Error('这里只接受 publishable 公钥或旧版 anon 公钥，切勿粘贴服务端密钥。')
}
export const cloudConfig = () => ({ url: pref('url') ?? '', key: pref('key') ?? '' })
function connect(url: string, key: string) {
  verifyConfig(url, key)
  client = createClient(url, key, {
    auth: { storageKey: namespace + 'auth-' + new URL(url).hostname, detectSessionInUrl: false },
  })
  remember('url', url)
  remember('key', key)
  return client
}
function failed(e: unknown) {
  set({
    busy: false,
    status: 'error',
    message:
      (e instanceof Error ? e.message : (e as { message?: string })?.message) ??
      '连接失败。请检查网络、项目配置及数据表。',
  })
}
export async function sendCode(url: string, key: string, email: string) {
  try {
    set({ busy: true })
    const next = url.trim().replace(/\/$/, '')
    verifyConfig(next, key.trim())
    const config = cloudConfig()
    const db = client && config.url === next && config.key === key.trim() ? client : connect(next, key.trim())
    const { error } = await db.auth.signInWithOtp({ email: email.trim() })
    if (error) throw error
    set({
      status: 'login',
      busy: false,
      email: email.trim(),
      message: '已请求邮件验证码。请检查邮箱与垃圾邮件。',
    })
  } catch (e) {
    failed(e)
  }
}
export async function verifyCode(token: string) {
  if (!client) return
  try {
    set({ busy: true })
    const { data, error } = await client.auth.verifyOtp({
      email: cloud.email,
      token: token.trim(),
      type: 'email',
    })
    if (error || !data.user) throw error ?? new Error('未完成登录')
    await bind(data.user.id, cloud.email)
  } catch (e) {
    failed(e)
  }
}
async function bind(uid: string, email: string) {
  owner = uid
  const saved = pref('bound') === uid ? Number(pref(mark())) || 0 : 0
  dirty = pref(mark() + '.dirty') === '1'
  set({
    email,
    status: 'ready',
    signedIn: true,
    message: '已登录，请选择首次同步方向',
    busy: false,
    revision: saved,
    linked: saved > 0,
  })
  if (saved > 0) {
    listen()
    await syncNow()
  }
}
export async function restoreCloud() {
  const { url, key } = cloudConfig()
  if (!url || !key || pref('reconnect') !== 'yes' || cloud.busy || cloud.signedIn) return
  set({ busy: true, status: 'syncing', message: '正在恢复云端会话' })
  try {
    const ticket = generation
    const { data, error } = await (client ?? connect(url, key)).auth.getUser()
    if (ticket !== generation) return
    if (error || !data.user) throw error ?? new Error('请重新验证邮箱')
    await bind(data.user.id, data.user.email ?? '')
  } catch (e) {
    failed(e)
  }
}
function listen() {
  if (!client || channel || !owner) return
  const ticket = generation
  channel = client
    .channel('forma-' + owner)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'forma_revisions', filter: 'owner_id=eq.' + owner },
      (event) => {
        if (ticket !== generation) return
        const next = Number((event.new as { revision?: number }).revision)
        if (next > cloud.revision) {
          remoteRevision = Math.max(remoteRevision, next)
          schedule()
        }
      },
    )
    .subscribe((status) => {
      if (ticket !== generation) return
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')
        set({ message: '实时连接暂时中断，切回页面或点同步可重试' })
      if (status === 'SUBSCRIBED') schedule()
    })
}
function schedule() {
  window.clearTimeout(timer)
  if (!cloud.linked || cloud.status === 'conflict') return
  timer = window.setTimeout(() => void syncNow(), 800)
}
privateChanges(() => {
  if (!cloud.linked) return
  dirty = true
  remember(mark() + '.dirty', '1')
  schedule()
})
const conflict = () =>
  set({
    busy: false,
    status: 'conflict',
    message: '两端都有数据。已暂停自动覆盖，请先备份再选择保留哪一端。',
  })
export async function syncNow(choice?: 'upload' | 'download') {
  if (!client || !owner || cloud.busy || (!choice && (!cloud.linked || cloud.status === 'conflict'))) return
  const ticket = generation
  const local = getPrivate()
  let known = local
  try {
    set({ busy: true, status: 'syncing', message: '正在核对版本' })
    if (!(await flushStorage())) throw new Error('未能保存到本地，已暂停同步')
    checkCurrent('private')
    if (ticket !== generation) return
    const { data, error } = await client
      .from('forma_profiles')
      .select('revision')
      .eq('owner_id', owner)
      .maybeSingle()
    if (ticket !== generation) return
    if (error) throw error
    let revision = Number(data?.revision ?? 0)
    checkCurrent('private')
    if (!choice && revision !== cloud.revision && (dirty || revision < cloud.revision)) return conflict()
    if (choice === 'upload' || (!choice && dirty)) {
      if (!local) throw new Error('请先新建个人档案')
      if (!choice && revision !== cloud.revision) return conflict()
      const { data: saved, error: putError } = await client.rpc('forma_save', {
        expected: revision,
        next_profile: cloudPayload(local),
      })
      if (ticket !== generation) return
      if (putError) throw putError
      if (!saved) return conflict()
      revision = Number(saved)
    } else if (choice === 'download' || revision !== cloud.revision) {
      if (!revision) throw new Error('云端没有档案。请先在有数据的设备上传。')
      const { data: row, error: readError } = await client
        .from('forma_profiles')
        .select('revision,payload')
        .eq('owner_id', owner)
        .single()
      if (ticket !== generation) return
      if (readError) throw readError
      if (getPrivate() !== local) return conflict()
      const profile: Profile = withDevicePhotos(validProfile(row.payload, getState().lib), local)
      const stored = replacePrivate(profile, 'cloud', choice === 'download')
      known = getPrivate()
      if (!(await stored)) throw new Error('本地写入失败，未推进版本，请先导出备份')
      if (ticket !== generation) return
      revision = Number(row.revision)
    }
    checkCurrent('private')
    dirty = getPrivate() !== known
    remember('bound', owner)
    remember(mark(), String(revision))
    remember(mark() + '.dirty', dirty ? '1' : '0')
    remember('reconnect', 'yes')
    set({ revision, linked: true, busy: false, status: 'live', message: '已同步 · 版本 ' + revision })
    listen()
    if (dirty || remoteRevision > revision) schedule()
  } catch (e) {
    if (ticket === generation) failed(e)
  }
}
export async function disconnect() {
  generation++
  window.clearTimeout(timer)
  const db = client,
    prev = channel
  remember('reconnect', 'no')
  remember('bound', '')
  if (owner) {
    remember(mark(), '0')
    remember(mark() + '.dirty', '0')
  }
  dirty = false
  owner = ''
  remoteRevision = 0
  client = undefined
  channel = undefined
  set({
    status: 'off',
    email: '',
    message: '仅本机保存',
    revision: 0,
    signedIn: false,
    linked: false,
    busy: false,
  })
  if (db) {
    try {
      if (prev) await db.removeChannel(prev)
      await db.auth.signOut({ scope: 'local' })
    } catch {
      // Remove this device's session even when the server is unreachable.
    } finally {
      db.auth.stopAutoRefresh()
    }
  }
  const url = pref('url')
  if (url && /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) {
    try {
      localStorage.removeItem(namespace + 'auth-' + new URL(url).hostname)
    } catch {
      /* Storage was disabled. */
    }
  }
}
window.addEventListener('online', () => {
  if (cloud.linked) schedule()
  else void restoreCloud()
})
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') schedule()
})

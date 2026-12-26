import { useSyncExternalStore } from 'react'
import { notify } from '@/state'

type Status = {
  state: 'unavailable' | 'loading' | 'ready' | 'waiting' | 'incomplete' | 'failed'
  text: string
}
const running: Status = { state: 'loading', text: '正在准备离线内容，请暂时保持联网。' }
let current: Status = running
const subscribers = new Set<() => void>()
const subscribe = (fn: () => void) => {
  subscribers.add(fn)
  return () => {
    subscribers.delete(fn)
  }
}
const publish = (state: Status['state'], text: string) => {
  current = { state, text }
  subscribers.forEach((fn) => fn())
}
export const useOffline = () => useSyncExternalStore(subscribe, () => current)
let registration: ServiceWorkerRegistration | undefined
let reportId = 0
const awaiting = '新版已下载。关闭所有 FORMA 页面后再打开即可更新，当前训练不会被中断。'
function review(worker: ServiceWorker, repair = false) {
  const id = ++reportId
  const channel = new MessageChannel()
  const stop = () => {
    clearTimeout(timeout)
    channel.port1.close()
  }
  const timeout = window.setTimeout(
    () => {
      stop()
      if (id === reportId) publish('failed', '暂时无法核对离线内容。请在联网时重试。')
    },
    repair ? 60000 : 6000,
  )
  channel.port1.onmessage = ({ data }) => {
    stop()
    if (id !== reportId) return
    if (data.error || !Number.isInteger(data.total)) publish('failed', '离线缓存未完成，请联网重试。')
    else if (data.missing > 0) publish('incomplete', '还缺 ' + data.missing + ' 项离线内容。联网后可补齐。')
    else publish('ready', '离线就绪 · ' + data.total + ' 项资源已缓存。断网时仍能查看图集、切换页面和记录。')
  }
  try {
    worker.postMessage(repair ? 'forma:repair' : 'forma:status', [channel.port2])
  } catch {
    stop()
    publish('failed', '无法访问离线内容，请联网重试。')
  }
}
function readStatus(repair = false) {
  const reg = registration
  if (!reg) return
  if (reg.waiting && reg.active) {
    reportId++
    publish('waiting', awaiting)
  } else if (reg.active?.state === 'activated') {
    // Reload can begin before activation and finish after its clients.claim().
    // Only the active release may reclaim that newly committed document.
    if (!navigator.serviceWorker.controller) reg.active.postMessage('forma:claim')
    review(reg.active, repair)
  }
}
const observed = new WeakSet<ServiceWorker>()
function watch(worker: ServiceWorker | null) {
  if (!worker || observed.has(worker)) return
  observed.add(worker)
  const update = () => {
    if (worker.state === 'redundant') {
      if (!registration?.active) publish('failed', '离线内容下载中断，请确认网络与浏览器可用空间。')
      else readStatus()
    } else if (worker.state === 'installed' && registration?.active && registration.active !== worker) {
      reportId++
      publish('waiting', awaiting)
      notify(awaiting, 'blue')
    } else if (worker.state === 'activated') readStatus()
  }
  worker.addEventListener('statechange', update)
  update()
}
function onInstall() {
  watch(registration?.installing ?? null)
}
function onControl() {
  readStatus()
}
export async function prepareOffline() {
  if (!import.meta.env.PROD) return publish('unavailable', '开发预览不启用离线缓存，请使用生产版。')
  if (!('serviceWorker' in navigator)) return publish('unavailable', '此浏览器暂不支持离线缓存。')
  publish('loading', running.text)
  try {
    registration = await navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js', {
      scope: './',
      updateViaCache: 'none',
    })
    registration.addEventListener('updatefound', onInstall)
    navigator.serviceWorker.addEventListener('controllerchange', onControl)
    watch(registration.installing)
    watch(registration.active)
    readStatus()
  } catch {
    publish('failed', '离线缓存未启用，在线使用不受影响。请联网重试。')
  }
}
export async function refreshOffline() {
  if (!registration) return prepareOffline()
  const repair = current.state === 'incomplete' || current.state === 'failed'
  publish('loading', repair ? '正在补齐离线内容。' : '正在检查版本。')
  try {
    if (repair && registration.active?.state === 'activated') {
      readStatus(true)
      return
    }
    await registration.update()
    if (!registration.installing && !registration.active && !registration.waiting) await prepareOffline()
    else if (!registration.installing) readStatus()
  } catch {
    if (registration.active) {
      readStatus()
      notify('暂时无法检查新版，已保留当前缓存。', 'gold')
    } else await prepareOffline()
  }
}

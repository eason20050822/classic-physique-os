import { useSyncExternalStore } from 'react'
type InstallPrompt = Event & { prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }> }
type Availability = 'installed' | 'installable' | 'browser'
let promptEvent: InstallPrompt | undefined
const standalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true
let status: Availability = 'browser'
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
const update = (value: Availability) => {
  status = value
  listeners.forEach((fn) => fn())
}
export function setupInstall() {
  if (standalone()) update('installed')
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    promptEvent = e as InstallPrompt
    update('installable')
  })
  window.addEventListener('appinstalled', () => {
    promptEvent = undefined
    update('installed')
  })
}
export const useInstall = () => useSyncExternalStore(subscribe, () => status)
export async function install() {
  if (!promptEvent) return
  const p = promptEvent
  promptEvent = undefined
  update('browser')
  try {
    const answer = await p.prompt()
    if (answer?.outcome === 'accepted') update('installed')
  } catch {
    update(standalone() ? 'installed' : 'browser')
  }
}

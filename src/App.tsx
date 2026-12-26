import { Component, lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { topDialog, subscribeDialog } from '@/ui/dialogStack'
import type { ComponentType, ReactNode } from 'react'
import { AlertCircle, CheckCircle2, RefreshCw, Download, X } from 'lucide-react'
import { Button, GlossLayer } from '@/ui'
import { useApp, exportBackup } from '@/state'
import type { Route, Tone } from '@/types'
import { Header, Side, Bottom, More, Profiles, nav } from './shell/navigation'
import DatePicker from './shell/DatePicker'
import QuickLog from './shell/QuickLog'
import Search from './shell/Search'
import Unreadable from './shell/Unreadable'
import './shell/frame.css'

const Onboarding = lazy(() => import('./shell/Onboarding'))
const Chat = lazy(() => import('./shell/Chat'))
const pages: Record<Route, ComponentType> = {
  dashboard: lazy(() => import('./features/dashboard')),
  physique: lazy(() => import('./features/physique')),
  checkin: lazy(() => import('./features/checkin')),
  workout: lazy(() => import('./features/workout')),
  programs: lazy(() => import('./features/programs')),
  nutrition: lazy(() => import('./features/nutrition')),
  peak: lazy(() => import('./features/peak')),
  recovery: lazy(() => import('./features/recovery')),
  health: lazy(() => import('./features/health')),
  coach: lazy(() => import('./features/coach')),
  exercises: lazy(() => import('./features/exercises')),
  equipment: lazy(() => import('./features/equipment')),
  settings: lazy(() => import('./features/settings')),
  sources: lazy(() => import('./features/sources')),
}
type Sheet = 'quick' | 'search' | 'onboard' | 'profile' | 'calendar' | 'chat' | 'more' | undefined
type Message = { message: string; tone: Tone }
function Toast() {
  const [flash, show] = useState<Message & { origin?: HTMLDialogElement }>()
  const layer = useSyncExternalStore(subscribeDialog, topDialog)
  useEffect(() => {
    let timer = 0
    const receive = (event: Event) => {
      const item = (event as CustomEvent<Message>).detail
      show({ ...item, origin: topDialog() })
      clearTimeout(timer)
      timer = window.setTimeout(() => show(undefined), item.tone === 'red' ? 7000 : 3000)
    }
    window.addEventListener('forma-toast', receive)
    return () => {
      window.removeEventListener('forma-toast', receive)
      clearTimeout(timer)
    }
  }, [])
  if (!flash || (layer && layer !== flash.origin && flash.tone !== 'red')) return null
  const Icon = flash.tone === 'green' ? CheckCircle2 : AlertCircle
  return createPortal(
    <div className={'feedback tone-' + flash.tone} role={flash.tone === 'red' ? 'alert' : 'status'}>
      <Icon size={18} />
      <span>{flash.message}</span>
      <button onClick={() => show(undefined)} aria-label="收起提示">
        <X size={16} />
      </button>
    </div>,
    layer ?? document.body,
  )
}
function Recovery({ warning }: { warning: string }) {
  const { profile, mode } = useApp()
  return (
    <div className="recovery-banner" role="alert">
      <div className="row">
        <AlertCircle size={19} />
        <strong>{warning}</strong>
      </div>
      <div className="row">
        <Button className="small" onClick={() => exportBackup(profile, mode)}>
          <Download />
          导出当前档案
        </Button>
        <Button className="small" onClick={() => location.reload()}>
          <RefreshCw />
          刷新
        </Button>
      </div>
    </div>
  )
}
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override render() {
    return this.state.failed ? (
      <Recovery warning="页面载入中断，请先备份记录，确认网络可用后刷新。" />
    ) : (
      this.props.children
    )
  }
}
function Busy() {
  return (
    <div className="wait-view" role="status">
      <span />
      正在加载
    </div>
  )
}
function Panels() {
  const [sheet, show] = useState<Sheet>()
  const { mode, date } = useApp()
  const close = () => show(undefined)
  useEffect(() => {
    const events = ['quick', 'onboard', 'chat', 'calendar'] as const
    const handlers = events.map((name) => {
      const f = () => show(name)
      window.addEventListener('forma-' + name, f)
      return () => window.removeEventListener('forma-' + name, f)
    })
    const shortcut = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        !e.isComposing &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault()
        show('search')
      }
    }
    const back = () => show(undefined)
    window.addEventListener('hashchange', back)
    window.addEventListener('keydown', shortcut)
    return () => {
      handlers.forEach((f) => f())
      window.removeEventListener('keydown', shortcut)
      window.removeEventListener('hashchange', back)
    }
  }, [])
  return (
    <>
      <Side show={show} />
      <div className="workspace">
        <div className="canvas">
          <Header show={show} />
          <Page />
        </div>
      </div>
      <Bottom show={show} />
      <Guard key={sheet ?? 'none'}>
        <Suspense fallback={<Busy />}>
          {sheet === 'more' && <More show={show} close={close} />}
          {sheet === 'profile' && <Profiles close={close} />}
          {sheet === 'search' && <Search close={close} />}
          {sheet === 'calendar' && <DatePicker close={close} />}
          {sheet === 'quick' && <QuickLog key={mode + date} close={close} />}
          {sheet === 'onboard' && <Onboarding close={close} />}
          {sheet === 'chat' && <Chat key={mode + date} close={close} />}
        </Suspense>
      </Guard>
    </>
  )
}
function Page() {
  const { route, date, mode, storageError } = useApp()
  useEffect(() => {
    document.title = nav[route][0] + ' · FORMA 古典健美'
  }, [route])
  const Current = pages[route]
  return (
    <main id="main-content" tabIndex={-1}>
      <Unreadable />
      {storageError && <Recovery warning={storageError} />}
      <Guard key={route + date + mode}>
        <Suspense fallback={<Busy />}>
          <Current />
        </Suspense>
      </Guard>
    </main>
  )
}
export default function App() {
  return (
    <div className="forma" data-terms="">
      <a
        className="jump-main"
        href="#main-content"
        tabIndex={0}
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main-content')?.focus()
        }}
      >
        跳到正文
      </a>
      <Panels />
      <GlossLayer />
      <Toast />
    </div>
  )
}

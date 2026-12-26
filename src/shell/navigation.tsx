import {
  Activity,
  BookOpen,
  BookOpenText,
  CalendarDays,
  CalendarRange,
  ChartNoAxesCombined,
  ChevronsUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Grid2X2,
  HeartPulse,
  LayoutDashboard,
  Plus,
  ScanLine,
  Search,
  Settings2,
  Soup,
  Trophy,
  UserRound,
  Weight,
  Images,
  NotepadText,
  WifiOff,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { navigate, setDate, setMode, setPro, useApp } from '@/state'
import { openCalendar, openQuickLog } from '@/state/overlays'
import { addDays, dayLabel, today } from '@/lib/time'
import { Button, Modal, Segments, Tag } from '@/ui'
import type { Route } from '@/types'
import { demoDate, demoShow, demoStart } from '@/data/registry'
import s from './navigation.module.css'

export const nav: Record<Route, [string, LucideIcon, string]> = {
  dashboard: ['训练总览', LayoutDashboard, '总览'],
  coach: ['教练周报', ChartNoAxesCombined, '教练'],
  workout: ['训练记录', Dumbbell, '训练'],
  programs: ['训练计划', CalendarRange, '计划'],
  nutrition: ['饮食管理', Soup, '饮食'],
  physique: ['形体追踪', ScanLine, '形体'],
  checkin: ['形体对比', Images, '对比'],
  recovery: ['恢复监测', Activity, '恢复'],
  health: ['健康指标', HeartPulse, '健康'],
  peak: ['巅峰与造型', Trophy, '巅峰周'],
  exercises: ['动作库', BookOpen, '动作'],
  equipment: ['器械库', Weight, '器械'],
  sources: ['术语与依据', BookOpenText, '术语'],
  settings: ['个人设置', Settings2, '设置'],
}
const sections: { label: string; routes: Route[] }[] = [
  { label: '训练管理', routes: ['dashboard', 'workout', 'nutrition', 'coach'] },
  { label: '备赛监测', routes: ['physique', 'recovery', 'peak'] },
  { label: '知识库', routes: ['exercises', 'equipment', 'sources'] },
]
const groups: Partial<Record<Route, Route[]>> = {
  workout: ['workout', 'programs'],
  physique: ['physique', 'checkin'],
  recovery: ['recovery', 'health'],
}
const baseRoute = (r: Route) => Object.values(groups).find((g) => g.includes(r))?.[0] ?? r
type UI = { show: (id: 'more' | 'profile' | 'search') => void }
function NavItem({
  id,
  close,
  short = false,
  exact = false,
}: {
  id: Route
  close?: () => void
  short?: boolean
  exact?: boolean
}) {
  const { route } = useApp()
  const [name, Icon, label] = nav[id]
  const active = (exact ? route : baseRoute(route)) === id
  return (
    <a
      href={'#/' + id}
      tabIndex={0}
      className={s.item}
      aria-label={name}
      aria-current={active ? 'page' : undefined}
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        close?.()
        navigate(id)
      }}
    >
      <Icon size={20} />
      <span>{short ? label : name}</span>
    </a>
  )
}
export function Side({ show }: UI) {
  const {
    mode,
    profile: { person },
  } = useApp()
  return (
    <aside className={s.sidebar} data-no-terms="">
      <a href="#/dashboard" tabIndex={0} aria-label="FORMA 训练总览" className={s.brand}>
        <img alt="" width="44" height="44" src={import.meta.env.BASE_URL + 'forma.svg'} />
        <div>
          <strong>FORMA</strong>
          <small>CLASSIC PHYSIQUE</small>
        </div>
      </a>
      <button className={s.search} onClick={() => show('search')} aria-keyshortcuts="Control+k Meta+k">
        <Search size={17} />
        全站搜索<kbd>Ctrl K</kbd>
      </button>
      <nav className={s.links} aria-label="主导航">
        {sections.map((g) => (
          <div key={g.label}>
            <h2>{g.label}</h2>
            {g.routes.map((id) => (
              <NavItem id={id} key={id} />
            ))}
          </div>
        ))}
      </nav>
      <div className={s.sideFoot}>
        <NavItem id="settings" />
        <button className={s.identity} onClick={() => show('profile')} aria-label="切换档案">
          {mode === 'demo' ? (
            <span
              className={s.avatar}
              style={{ backgroundImage: 'url(' + import.meta.env.BASE_URL + 'images/hero.webp)' }}
            />
          ) : (
            <span className={s.user}>
              <UserRound size={21} />
            </span>
          )}
          <span>
            <b>{person.name}</b>
            <small>{mode === 'demo' ? '16 周体验档案' : '个人档案'}</small>
          </span>
          <ChevronsUpDown size={16} />
        </button>
      </div>
    </aside>
  )
}
function Edition() {
  const { pro } = useApp()
  return (
    <Segments
      label="解读视角"
      items={[
        { value: 'easy', label: '小白版' },
        { value: 'pro', label: '专业版' },
      ]}
      value={pro ? 'pro' : 'easy'}
      onChange={(v) => setPro(v === 'pro')}
    />
  )
}
function DateControl() {
  const { mode, date } = useApp()
  const min = mode === 'demo' ? demoStart : '1900-01-01',
    max = mode === 'demo' ? demoShow : '2200-12-31'
  return (
    <div className={s.date}>
      <button aria-label="前一天" disabled={date <= min} onClick={() => setDate(addDays(date, -1))}>
        <ChevronLeft size={16} />
      </button>
      <button aria-label={'选择日期 ' + date} onClick={openCalendar}>
        <CalendarDays size={16} />
        <span className={s.longDate}>
          {date.slice(0, 4)}年{dayLabel(date)}
        </span>
        <span className={s.shortDate}>
          {+date.slice(5, 7)}月{+date.slice(-2)}日
        </span>
        <ChevronDown size={14} />
      </button>
      <button aria-label="后一天" disabled={date >= max} onClick={() => setDate(addDays(date, 1))}>
        <ChevronRight size={16} />
      </button>
    </div>
  )
}
export function Header({ show }: UI) {
  const { route, mode, pro } = useApp()
  const [offline, setOffline] = useState(!navigator.onLine)
  useEffect(() => {
    const refresh = () => setOffline(!navigator.onLine)
    window.addEventListener('online', refresh)
    window.addEventListener('offline', refresh)
    return () => {
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', refresh)
    }
  }, [])
  const group = groups[baseRoute(route)]
  return (
    <>
      <header className={s.top} data-no-terms="">
        <div className={s.title}>
          <button className={s.brandSmall} aria-label="打开导航" onClick={() => show('more')}>
            <img src={import.meta.env.BASE_URL + 'forma.svg'} alt="" width="34" height="34" />
          </button>
          <h1>{nav[route][0]}</h1>
        </div>
        <DateControl />
        <div className={s.actions}>
          <button className={s.searchIcon} aria-label="全站搜索" onClick={() => show('search')}>
            <Search size={20} />
          </button>
          <div className={s.edition}>
            <Edition />
          </div>
          <button
            className={s.smallEd}
            onClick={() => setPro(!pro)}
            aria-label={pro ? '切换至小白版' : '切换至专业版'}
          >
            {pro ? '专业' : '小白'}
          </button>
          <button
            className={s.profile}
            onClick={() => show('profile')}
            aria-label={mode === 'demo' ? '体验模式，切换个人档案' : '个人模式，切换体验档案'}
          >
            <span />
            {mode === 'demo' ? '体验' : '个人'}
            <span>模式</span>
            <ChevronDown size={14} />
          </button>
          <Button variant="gold" className={s.add} onClick={openQuickLog}>
            <Plus />
            快速记录
          </Button>
        </div>
      </header>
      {offline && (
        <div className={s.notice} role="status">
          <WifiOff size={16} />
          离线使用中，记录保存在此设备。
        </div>
      )}
      {group && (
        <nav className={s.tabs} aria-label="模块切换">
          {group.map((id) => (
            <NavItem key={id} id={id} exact />
          ))}
        </nav>
      )}
    </>
  )
}
export function Bottom({ show }: UI) {
  const active = baseRoute(useApp().route)
  return (
    <nav className={s.bottom} aria-label="快捷导航" data-no-terms="">
      <NavItem id="dashboard" short />
      <NavItem id="workout" short />
      <button className={s.quick} aria-label="快速记录" onClick={openQuickLog}>
        <i>
          <Plus size={24} />
        </i>
        <span>记录</span>
      </button>
      <NavItem id="nutrition" short />
      <button
        className={s.item}
        aria-current={!['dashboard', 'workout', 'nutrition'].includes(active) ? 'page' : undefined}
        onClick={() => show('more')}
      >
        <Grid2X2 size={20} />
        <span>更多</span>
      </button>
    </nav>
  )
}
export function More({ close, show }: UI & { close: () => void }) {
  return (
    <Modal open title="全部功能" onClose={close}>
      <div className="stack">
        <div className="between">
          <Button variant="outline" onClick={() => show('search')}>
            <Search />
            全站搜索
          </Button>
          <Edition />
        </div>
        <nav className={s.more} aria-label="全部功能">
          {[...sections, { label: ' ', routes: ['settings'] as Route[] }]
            .flatMap((g) => g.routes)
            .flatMap((r) => groups[r] ?? [r])
            .map((id) => (
              <NavItem id={id} close={close} key={id} exact />
            ))}
        </nav>
        <Button variant="outline" onClick={() => show('profile')}>
          <UserRound />
          管理档案
        </Button>
      </div>
    </Modal>
  )
}
export function Profiles({ close }: { close: () => void }) {
  const { hasPrivate, mode, profile, date } = useApp()
  function switchTo(m: 'private' | 'demo') {
    close()
    if (mode !== m) setMode(m)
  }
  return (
    <Modal open title="选择档案" onClose={close}>
      <div className="stack">
        <div className="between">
          <strong className={s.profileName}>{profile.person.name}</strong>
          <Tag tone="green">
            {date} · {mode === 'demo' ? '模拟' : '个人'}
          </Tag>
        </div>
        <button className={s.choose} aria-pressed={mode === 'demo'} onClick={() => switchTo('demo')}>
          <Trophy />
          <span>
            <b>体验模式</b>
            <small>浏览完整 16 周模拟备赛。修改只留在这台设备，随时可重置。</small>
          </span>
        </button>
        <button className={s.choose} aria-pressed={mode === 'private'} onClick={() => switchTo('private')}>
          <UserRound />
          <span>
            <b>{hasPrivate ? '个人模式' : '新建个人档案'}</b>
            <small>
              {hasPrivate ? '恢复你的独立记录与计划。' : '约 30 秒，自动生成训练计划、饮食目标和形体优先项。'}
            </small>
          </span>
        </button>
        <div className="row">
          <Button
            onClick={() => {
              close()
              setDate(mode === 'demo' ? demoDate : today())
            }}
          >
            <CalendarDays />
            {mode === 'demo' ? '回到第 12 周' : '回到今天'}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              close()
              navigate('settings')
            }}
          >
            <NotepadText />
            备份与设置
          </Button>
        </div>
      </div>
    </Modal>
  )
}

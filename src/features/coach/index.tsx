import { useEffect, useMemo, useState } from 'react'
import { ArrowUp } from 'lucide-react'
import { useApp } from '@/state'
import { Actions } from './Actions'
import { Evidence } from './Evidence'
import { Overview } from './Overview'
import { buildReview } from './review'
import { Trend } from './Trend'
import { Volume } from './Volume'
import s from './coach.module.css'

const sections = [
  ['coach-trend', '趋势对照'],
  ['coach-evidence', '诊断依据'],
  ['coach-volume', '肌群训练量'],
  ['coach-actions', '行动清单'],
] as const

function jump(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  el.focus({ preventScroll: true })
  if (id === 'coach-overview') window.scrollTo({ top: 0 })
  else el.scrollIntoView({ block: 'start' })
}

function Contents() {
  const [current, setCurrent] = useState<string>()
  useEffect(() => {
    const targets = sections.map(([id]) => document.getElementById(id))
    const update = () => {
      const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
      setCurrent(
        (bottom ? targets.at(-1) : targets.findLast((el) => el && el.getBoundingClientRect().top < 105))?.id,
      )
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  return (
    <nav className={s.contents} aria-label="周报目录">
      <button type="button" aria-label="回到战备摘要" onClick={() => jump('coach-overview')}>
        <ArrowUp size={17} />
      </button>
      {sections.map(([id, title]) => (
        <button
          type="button"
          key={id}
          aria-current={current === id ? 'location' : undefined}
          onClick={() => jump(id)}
        >
          {title}
        </button>
      ))}
    </nav>
  )
}

export default function Coach() {
  const { brain, date, day, profile, lib } = useApp()
  const r = useMemo(() => buildReview({ brain, date, day, profile, lib }), [brain, date, day, profile, lib])
  return (
    <div className={'stack ' + s.coach}>
      <div id="coach-overview" tabIndex={-1}>
        <Overview r={r} />
      </div>
      <Contents />
      <div id="coach-trend" tabIndex={-1}>
        <Trend r={r} />
      </div>
      <div id="coach-evidence" tabIndex={-1}>
        <Evidence r={r} />
      </div>
      <div id="coach-volume" tabIndex={-1}>
        <Volume r={r} />
      </div>
      <div id="coach-actions" tabIndex={-1}>
        <Actions r={r} />
      </div>
    </div>
  )
}

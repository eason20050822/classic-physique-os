import { useEffect, useState } from 'react'
import { Check, Pause, Play, SkipForward, Timer } from 'lucide-react'
import { useApp } from '@/state'
import { namespace } from '@/state/persistence'
import type { TrainingSet } from '@/types'
import { Progress } from '@/ui'
import type { TimerState } from './rest'
import { leftMs, recoverTimer, updateTimer } from './rest'
import styles from './RestTimer.module.css'

function storedTimer(key: string): TimerState | undefined {
  try {
    return recoverTimer(sessionStorage.getItem(key), Date.now())
  } catch {
    return
  }
}

function RestBar({ timer, change }: { timer: TimerState; change: (next?: TimerState) => void }) {
  const [now, setNow] = useState(Date.now)
  const paused = timer.frozen !== undefined
  const ms = leftMs(timer, now)
  const ended = ms === 0

  useEffect(() => {
    if (paused || ended) return
    // Background tabs may miss ticks. Always derive the display from wall time.
    const tick = () => setNow(Date.now())
    const id = window.setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('pageshow', tick)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('pageshow', tick)
      window.removeEventListener('focus', tick)
    }
  }, [paused, ended])

  function modify(add: boolean) {
    const instant = Date.now()
    setNow(instant)
    change(updateTimer(timer, instant, add ? 'extend' : paused ? 'resume' : 'pause'))
  }
  const seconds = Math.ceil(ms / 1000)
  const clock =
    String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
  return (
    <div className={styles.dock}>
      <section aria-label="组间休息计时器" className={styles.bar} data-ended={ended}>
        <div className={styles.controls}>
          <div className={styles.count}>
            {ended ? <Check size={21} /> : <Timer size={21} />}
            <div>
              <div role="status">{ended ? '休息结束' : paused ? '已暂停' : '已记 · 休息'}</div>
              <strong role="timer">{clock}</strong>
            </div>
          </div>
          {!ended && (
            <button type="button" aria-label={paused ? '继续计时' : '暂停计时'} onClick={() => modify(false)}>
              {paused ? <Play size={18} /> : <Pause size={18} />}
              <span>{paused ? '继续' : '暂停'}</span>
            </button>
          )}
          <button type="button" onClick={() => modify(true)} aria-label="加时 30 秒">
            +30 秒
          </button>
          <button type="button" onClick={() => change()}>
            {!ended && <SkipForward size={17} />}
            {ended ? '知道了' : '跳过'}
          </button>
        </div>
        <Progress label="休息剩余时间" value={ms} max={timer.duration} tone={ended ? 'green' : 'gold'} />
      </section>
    </div>
  )
}

export function useRestTimer() {
  const { mode, date, day, brain, lib } = useApp()
  const key = namespace + 'rest.' + mode + '.' + date
  const [timer, setTimer] = useState(() => storedTimer(key))
  const source = timer && day.sets.find((s) => s.id === timer.setId)
  const allowed =
    !!source &&
    !brain.pause &&
    brain.dayType !== '休息' &&
    !lib.exercise[source.exerciseId]?.caution.some((j) => brain.soreJoints.includes(j))

  useEffect(() => {
    try {
      if (timer && allowed) sessionStorage.setItem(key, JSON.stringify(timer))
      else sessionStorage.removeItem(key)
    } catch {
      // A browser can disallow storage. In-memory timing still works.
    }
    if (timer && !allowed) setTimer(undefined)
  }, [timer, key, allowed])

  function start(set: TrainingSet, automatic: boolean) {
    const duration = automatic ? set.rest * 1000 : 0
    setTimer(duration > 0 ? { setId: set.id, duration, deadline: Date.now() + duration } : undefined)
  }
  const bar = timer && allowed ? <RestBar key={timer.setId} timer={timer} change={setTimer} /> : null
  return { bar, start }
}

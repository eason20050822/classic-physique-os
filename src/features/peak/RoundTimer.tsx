import { useEffect, useState } from 'react'
import { Play, RotateCcw, Square } from 'lucide-react'
import { useApp } from '@/state'
import { Button, Progress } from '@/ui'
import s from './peak.module.css'

export type Cues = [string, number][]

// One deliberately started round. The caller keys the timer by pose or drill.
// Hiding the page stops the countdown, so a missed cue never implies completion.
export function RoundTimer({ cues }: { cues: Cues }) {
  const { brain } = useApp()
  const [start, setStart] = useState<number>()
  const [elapsed, setElapsed] = useState(0)
  const duration = cues.reduce((sum, [, seconds]) => sum + seconds, 0)
  const finished = elapsed >= duration
  const active = start !== undefined
  useEffect(() => {
    if (start === undefined) return
    function stop() {
      if (document.hidden) {
        setStart(undefined)
        setElapsed(0)
      }
    }
    const tick = window.setInterval(() => {
      const current = Math.floor((Date.now() - start) / 1000)
      setElapsed(Math.max(0, Math.min(current, duration)))
      if (current >= duration) setStart(undefined)
    }, 100)
    document.addEventListener('visibilitychange', stop)
    return () => {
      window.clearInterval(tick)
      document.removeEventListener('visibilitychange', stop)
    }
  }, [start, duration])

  let boundary = 0
  const cue = cues.find(([, seconds]) => {
    boundary += seconds
    return elapsed < boundary
  })
  if (brain.pause) return <p className="negative">当日已暂停练习，仅供查看分解。</p>
  return (
    <div className={s.timer}>
      <div className={s.timerRow}>
        <div className={s.clock}>
          <strong role="timer" className="figure">
            {String(active ? boundary - elapsed : finished ? 0 : duration).padStart(2, '0')}
          </strong>
          <small>秒</small>
        </div>
        <div>
          <h3 aria-live="polite">{active ? cue?.[0] : finished ? '本轮结束' : '单轮跟练'}</h3>
          <p className="meta">
            {active ? elapsed + ' / ' + duration + ' 秒' : finished ? '先放松，平稳换气' : '全程自然换气'}
          </p>
        </div>
        {active ? (
          <Button
            variant="danger"
            onClick={() => {
              setStart(undefined)
              setElapsed(0)
            }}
          >
            <Square />
            停止
          </Button>
        ) : (
          <Button
            variant="gold"
            onClick={() => {
              setElapsed(0)
              setStart(Date.now())
            }}
          >
            {finished ? <RotateCcw /> : <Play />}
            {finished ? '再练一轮' : '开始计时'}
          </Button>
        )}
      </div>
      {(active || finished) && (
        <Progress label="跟练进度" value={elapsed} max={duration} tone={finished ? 'green' : 'gold'} />
      )}
    </div>
  )
}

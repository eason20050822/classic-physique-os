import { useMemo } from 'react'
import type { ReactNode } from 'react'
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  Moon,
  Percent,
  Ruler,
  Scale,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { assess } from '@/lib/brain'
import { fmt, round } from '@/lib/time'
import { navigate, useApp } from '@/state'
import { openQuickLog } from '@/state/overlays'
import type { Brain } from '@/types'
import { Sparkline } from './Line'
import styles from './dashboard.module.css'

type MetricProps = {
  title: string
  icon: LucideIcon
  color: string
  values: (number | undefined)[]
  unit: string
  note: ReactNode
  destination: string
  onClick: () => void
  digits?: number
}

function Metric({
  title,
  icon: Icon,
  color,
  values,
  unit,
  note,
  destination,
  onClick,
  digits = 1,
}: MetricProps) {
  const value = values.at(-1)
  return (
    <button type="button" className={'panel ' + styles.metric} onClick={onClick} title={destination}>
      <span className={styles.metricTitle}>
        <Icon style={{ color }} size={18} />
        {title}
        <ChevronRight size={15} />
      </span>
      <span className={styles.metricRow}>
        <span className={styles.metricValue}>
          <span className="figure">{fmt(value, digits)}</span>
          {value !== undefined && <span>{unit}</span>}
        </span>
        <span className={styles.sparkArea} style={{ color }}>
          <Sparkline values={values} />
        </span>
      </span>
      <span className={styles.metricNote}>{note}</span>
      <span className="sr-only">，{destination}</span>
    </button>
  )
}

function Change({
  values,
  period = 1,
  unit,
}: {
  values: (number | undefined)[]
  period?: 1 | 7
  unit: string
}) {
  const current = values.at(-1),
    previous = values.at(-1 - period)
  if (current === undefined) return <span className="gold">去记录</span>
  if (previous === undefined) return <>已记录</>
  const delta = round(current - previous)
  const label = period === 1 ? '昨日' : '上周同日'
  const Arrow = delta > 0 ? ArrowUpRight : ArrowDownRight
  if (!delta) return <>与{label}持平</>
  return (
    <>
      较{label}
      <span className={styles.difference}>
        <Arrow size={15} />
        <span className="sr-only">{delta > 0 ? '增加' : '减少'}</span>
        {fmt(Math.abs(delta))} {unit}
      </span>
    </>
  )
}

function readiness(b: Brain) {
  // An undocumented day has a conservative score cap in the coach, not an observation.
  return b.confidence === '待记录' && !b.pause ? undefined : b.readiness
}

export function Metrics() {
  const { brain, day, profile, date, lib } = useApp()
  const days = new Map(brain.days14.map((d) => [d.date, d]))
  const series = brain.series.slice(-14)
  const scores = useMemo(() => {
    const history = new Map(brain.days14.map((d) => [d.date, d]))
    return brain.series.slice(-14).map((p) => {
      if (p.date === date) return readiness(brain)
      const d = history.get(p.date)
      if (!d?.recovery && !d?.health && !d?.peak) return undefined
      return readiness(assess(profile, p.date, lib))
    })
  }, [brain, date, profile, lib])
  const weights = series.map((p) => p.weight)
  const sleep = series.map((p) => days.get(p.date)?.recovery?.sleep)
  const useFat =
    day.measurements?.waist === undefined &&
    (day.bodyFat !== undefined ||
      (!brain.days14.some((d) => d.measurements?.waist !== undefined) &&
        brain.days14.some((d) => d.bodyFat !== undefined)))
  const body = series.map((p) => (useFat ? days.get(p.date)?.bodyFat : days.get(p.date)?.measurements?.waist))
  const scoreColor = brain.pause
    ? 'var(--red)'
    : brain.deload || brain.soreJoints.length || brain.confidence !== '充足'
      ? 'var(--gold)'
      : 'var(--green)'
  const hasReadiness = scores.at(-1) !== undefined
  const scoreText = !hasReadiness
    ? '记录恢复'
    : brain.confidence === '有限' && !brain.deload && !brain.soreJoints.length
      ? '信息有限'
      : brain.readinessText
  const hasBody = body.at(-1) !== undefined
  const bodyTitle = useFat ? (profile.person.fatEstimated ? '体脂率估计' : '体脂率') : '腰围'

  return (
    <div className={styles.metrics}>
      <Metric
        title="战备指数"
        icon={Activity}
        values={scores}
        color={scoreColor}
        unit="/ 100"
        digits={0}
        note={
          <span style={{ color: scoreColor }} className={styles.scoreText}>
            {scoreText}
          </span>
        }
        destination={hasReadiness ? '查看教练周报' : '记录恢复状态'}
        onClick={() => navigate(hasReadiness ? 'coach' : 'recovery')}
      />
      <Metric
        title="晨起体重"
        icon={Scale}
        values={weights}
        color="var(--gold)"
        unit="kg"
        note={<Change values={weights} unit="kg" />}
        destination={day.weight === undefined ? '记录晨重' : '查看体型数据'}
        onClick={day.weight === undefined ? openQuickLog : () => navigate('physique')}
      />
      <Metric
        title={bodyTitle}
        icon={useFat ? Percent : Ruler}
        values={body}
        color="var(--blue)"
        unit={useFat ? '%' : 'cm'}
        note={<Change values={body} period={7} unit={useFat ? '个百分点' : 'cm'} />}
        destination={hasBody ? '查看体型数据' : '记录' + bodyTitle}
        onClick={hasBody ? () => navigate('physique') : openQuickLog}
      />
      <Metric
        title="睡眠时长"
        icon={Moon}
        values={sleep}
        color="var(--violet)"
        unit="h"
        note={<Change values={sleep} unit="h" />}
        destination="查看恢复记录"
        onClick={() => navigate('recovery')}
      />
    </div>
  )
}

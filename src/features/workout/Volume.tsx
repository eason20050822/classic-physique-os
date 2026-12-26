import { ChartNoAxesColumn, ChevronRight } from 'lucide-react'
import { navigate, useApp } from '@/state'
import { addDays, signed } from '@/lib/time'
import type { Load } from '@/types'
import { Button, Card, Gloss, Science, Term, Title } from '@/ui'
import styles from './Volume.module.css'

function Band({ load, logged, before }: { load: Load; logged: boolean; before: boolean }) {
  const { muscle, sets, previous, mev, mav, mrv, status, tone } = load
  const scale = Math.max(sets, mrv * 1.18)
  const percent = (n: number) => (n / scale) * 100 + '%'
  const change = sets === previous ? '持平' : signed(sets - previous, 0) + ' 组'
  return (
    <li className={styles.band + ' tone-' + (logged ? tone : 'muted')}>
      <div className={styles.label}>
        <h3>{muscle}</h3>
        <span>
          <strong>{logged ? sets : '—'}</strong> 组
        </span>
        <b>{logged ? status : '待记录'}</b>
        <small>
          前 7 天 {before ? previous + ' 组' : '—'}
          {before && logged ? ' · ' + change : ''}
        </small>
      </div>
      <div className={styles.scale} aria-hidden="true" data-empty={!logged}>
        <i style={{ width: percent(mev) }} />
        <i style={{ width: percent(mav - mev) }} />
        <i style={{ width: percent(mrv - mav) }} />
        <i />
        {logged && (
          <>
            <span className={styles.unfilled} style={{ left: percent(sets) }} />
            <span className={styles.pointer} style={{ left: percent(sets) }} />
          </>
        )}
      </div>
      <p className={styles.marks} data-crowded={sets > mrv * 1.45}>
        <span style={{ left: percent(mev) }}>MEV {mev}</span>
        <span style={{ left: percent(mav) }}>MAV {mav}</span>
        <span style={{ left: percent(mrv) }}>MRV {mrv}</span>
      </p>
    </li>
  )
}

function range(date: string, offset: number) {
  const first = addDays(date, offset - 6)
  const end = addDays(date, offset)
  return first.slice(5).replace('-', '/') + ' – ' + end.slice(5).replace('-', '/')
}

export function Volume() {
  const { brain, date } = useApp()
  const first = addDays(date, -6)
  const days = brain.days7.filter((d) => d.sets.length > 0).length
  const previous = brain.days14.filter((d) => d.date < first && d.sets.length > 0).length
  const count = brain.volume.reduce((n, v) => n + v.sets, 0)
  const next = ['excess', 'deload', 'low'].map((k) => brain.alerts.find((a) => a.key === k)).find(Boolean)
  const tip = brain.pause
    ? '先暂停训练，核对恢复记录。'
    : !days
      ? '近 7 天还没有训练组。记录正式组后再看各肌群的训练量。'
      : brain.soreJoints.length
        ? '先避开不适部位，别为了补足组数勉强训练。'
        : brain.phase === '巅峰周'
          ? '按巅峰周日历减量，不追平前一周的组数。'
          : (next?.simple ?? '下次先核对有没有漏记，再按动作建议调整。无需把每个肌群都练到上限。')
  return (
    <Card className={styles.card}>
      <Title
        icon={<ChartNoAxesColumn size={20} />}
        action={
          <Button variant="ghost" className="small" onClick={() => navigate('coach')}>
            查看周报
            <ChevronRight />
          </Button>
        }
      >
        肌群训练量
      </Title>
      <p className={styles.dates}>
        近 7 天 {range(date, 0)} / 前 7 天 {range(date, -7)}
      </p>
      <div className={styles.overview}>
        <div>
          <span className="figure">{days ? count : '—'}</span>
          <span>组 · 近 7 天</span>
        </div>
        <div>
          <p>
            <Gloss>{tip}</Gloss>
          </p>
          <p className="meta">
            近 7 天有 {days} 天记录了训练组，前 7 天有 {previous} 天。只比较已记录的工作组。
          </p>
        </div>
      </div>
      <Science label="工作组与训练量区间">
        <p>
          计入所选日期及之前 6 天，和再往前 7 天对照。只统计 <Term>RIR</Term> ≤ 4
          的正式组，每组只归入主肌群。热身组和协同肌群不重复计入，缺少记录时无法判断实际训练量。
        </p>
        <p>
          <Term>MEV</Term> 为起始参考，<Term>MAV</Term> 标出适中区间上沿，<Term>MRV</Term>{' '}
          是恢复压力的观察线。参考值按肌群与训练年限粗分，仍需结合表现和恢复调整。
        </p>
        {next && !brain.pause && !brain.soreJoints.length && brain.phase !== '巅峰周' && (
          <p>
            <Gloss>{next.science}</Gloss>
          </p>
        )}
      </Science>
      <div className={styles.key}>
        <span>偏少</span>
        <span>适中</span>
        <span>偏高</span>
        <span>过量</span>
      </div>
      <ul className={styles.grid} aria-label="各肌群近七天工作组与前七天对照">
        {brain.volume.map((v) => (
          <Band key={v.muscle} load={v} logged={days > 0} before={previous > 0} />
        ))}
      </ul>
    </Card>
  )
}

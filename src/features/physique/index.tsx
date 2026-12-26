import { useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { ChevronRight, Ruler } from 'lucide-react'
import { physiquePriorities } from '@/lib/priorities'
import { fmt, signed } from '@/lib/time'
import { useApp } from '@/state'
import { Button, Card, Insight } from '@/ui'
import Trends from './History'
import MeasurementEditor from './MeasurementEditor'
import Priorities from './Priorities'
import { Differences, Proportions } from './Proportions'
import { Competition, countdown, Season } from './Season'
import { change, comparison, deltaUnit, historyUntil, readout, shortDate } from './readings'
import type { History, Measure, Metric } from './readings'
import s from './physique.module.css'

function focusArea(ref: RefObject<HTMLElement | null>) {
  ref.current?.focus({ preventScroll: true })
  ref.current?.scrollIntoView({ block: 'start' })
}

function Summary({ history, record, season }: { history: History; record: () => void; season: () => void }) {
  const { date, day, profile, brain } = useApp()
  function comparisonText(metric: 'weight' | 'bodyFat') {
    const { latest, prior, delta } = history.observations(metric)
    if (!latest) return '尚无记录'
    if (latest.date !== date)
      return (
        '上次 ' + shortDate(latest.date) + ' · ' + readout(latest.value) + (metric === 'weight' ? ' kg' : '%')
      )
    if (!prior) return '首次记录'
    return '较 ' + shortDate(prior.date) + ' ' + change(delta) + ' ' + deltaUnit(metric)
  }
  const count = brain.series.at(-1)?.count ?? 0
  const prevCount = brain.series.at(-8)?.count ?? 0
  const rapid = brain.alerts.some((a) => a.key === 'fast')
  const metrics = [
    ['当日晨重', readout(day.weight), 'kg', comparisonText('weight')],
    ['7 日均重', fmt(brain.avg, 2), 'kg', '近 7 天记录 ' + count + ' 次'],
    [
      '均重周变化',
      signed(brain.rate, 2),
      '%',
      rapid
        ? '注意下降速度'
        : brain.rate !== undefined
          ? '前周 ' + fmt(brain.previousAvg, 2) + ' kg'
          : '需两周各记录 ≥4 次',
    ],
    ['体脂估值', readout(day.bodyFat), '%', comparisonText('bodyFat')],
  ]
  return (
    <Card className={s.summary}>
      <div className={s.overview}>
        {metrics.map(([label, value, unit, context], i) => (
          <div className={s.stat} key={label}>
            <span>{label}</span>
            <div className={i === 0 || (i === 2 && rapid) ? 'gold' : ''}>
              <b className="figure">{value}</b>
              {value !== '—' && <span>{unit}</span>}
            </div>
            <small>{context}</small>
          </div>
        ))}
        <div className={s.actions}>
          <Button variant="gold" onClick={record}>
            <Ruler />
            记录围度
          </Button>
          <button
            className={s.phaseLink}
            type="button"
            onClick={season}
            aria-label={
              '前往训练阶段，' +
              brain.phase +
              '，' +
              countdown(brain.daysLeft, profile.person.goal === '备赛')
            }
          >
            {brain.phase} · {countdown(brain.daysLeft, profile.person.goal === '备赛')}
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
      {brain.rate === undefined && count > 0 && (
        <p className={s.coverage}>
          近 7 天与此前 7 天分别有 {count} 次、{prevCount} 次晨重，先积累记录再比较速度。
        </p>
      )}
    </Card>
  )
}

type Editor = { type: 'measurement'; when: string } | { type: 'targets' }

export default function Physique() {
  const { profile, date, brain, lib } = useApp()
  const [editor, setEditor] = useState<Editor>()
  const [selected, select] = useState<Measure>()
  const [metric, setMetric] = useState<Metric>('weight')
  const trends = useRef<HTMLDivElement>(null)
  const season = useRef<HTMLDivElement>(null)
  const history = useMemo(() => historyUntil(profile.days, date), [profile.days, date])
  const priorities = useMemo(() => physiquePriorities(profile, date, brain, lib), [profile, date, brain, lib])
  const rows = comparison(history, priorities.targets)
  const active = selected ?? priorities.rows[0]?.key ?? rows.find((r) => r.latest)?.key ?? 'shoulders'
  const alerts = brain.alerts.filter((a) => ['fast', 'protect', 'plateau', 'stage-review'].includes(a.key))
  const edit = (when: string) => setEditor({ type: 'measurement', when })
  const record = () => edit(date)
  function showTrend(key: Measure) {
    setMetric(key)
    focusArea(trends)
  }
  return (
    <div className={'stack ' + s.page}>
      <Summary history={history} record={record} season={() => focusArea(season)} />
      {alerts.map((advice) => (
        <Insight key={advice.key} advice={advice} link />
      ))}
      <div className={s.pair}>
        <Proportions
          rows={rows}
          selected={active}
          select={select}
          edit={() => setEditor({ type: 'targets' })}
        />
        <Differences
          rows={rows}
          selected={active}
          select={select}
          history={showTrend}
          record={record}
          date={date}
        />
      </div>
      <div className={s.pair}>
        <Competition last={history.observations('weight').latest} />
        <div className={s.anchor} tabIndex={-1} ref={trends} role="region" aria-label="历史趋势">
          <Trends history={history} metric={metric} onChange={setMetric} edit={edit} />
        </div>
      </div>
      <div className={s.pair}>
        <div className={s.anchor} tabIndex={-1} ref={season} role="region" aria-label="训练阶段">
          <Season />
        </div>
        <Priorities
          priorities={priorities}
          readings={rows}
          selected={active}
          select={select}
          record={record}
        />
      </div>
      {editor && (
        <MeasurementEditor
          when={editor.type === 'measurement' ? editor.when : undefined}
          close={() => setEditor(undefined)}
        />
      )}
    </div>
  )
}

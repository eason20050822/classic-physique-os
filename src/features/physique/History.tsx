import { useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { ChartSpline, ChevronLeft, ChevronRight, Pencil } from 'lucide-react'
import { demoStart } from '@/data/registry'
import { clamp, fmt, round } from '@/lib/time'
import { useApp } from '@/state'
import { Button, Card, Empty, Segments, Title } from '@/ui'
import { Basis } from './Sources'
import { change, deltaUnit, metrics, names, readout, shortDate, units, valueFor } from './readings'
import type { History, Metric } from './readings'
import s from './history.module.css'

type Point = { date: string; value?: number; average?: number; count: number }
type Edit = (date: string) => void
const periods = [
  { value: '7', label: '7 天' },
  { value: '30', label: '30 天' },
  { value: '112', label: '16 周' },
] as const

function yAxis(data: Point[]) {
  const values = data.flatMap((d) => [d.value, d.average]).filter((n) => n !== undefined)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = round(max - min, 5)
  const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 125].find((n) => n * 3 >= span) ?? 125
  const start = Math.max(0, Math.floor((min + max) / (2 * step) + 0.5) - 2)
  const top = (start + 4) * step
  const y = (v: number) => clamp((100 * (top - v)) / (4 * step), 0, 100)
  return { y, ticks: Array.from({ length: 5 }, (_, i) => fmt(top - i * step, step < 1 ? 1 : 0)) }
}

function Series({
  values,
  x,
  color,
  label,
}: {
  values: (number | undefined)[]
  x: (i: number) => number
  color: string
  label: string
}) {
  const segments = values.map((y, i) => {
    if (y === undefined) return ''
    return (values[i - 1] === undefined ? 'M' : 'L') + x(i) + ' ' + y
  })
  return (
    <div className={s.trace} style={{ color }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={label}>
        <path
          d={segments.join(' ')}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {values.map((y, i) => {
        const end = values[i - 1] === undefined || values[i + 1] === undefined
        return y !== undefined && (end || values.length <= 16) ? (
          <i key={i} style={{ left: x(i) + '%', top: y + '%' }} />
        ) : null
      })}
    </div>
  )
}

type PlotProps = {
  data: Point[]
  metric: Metric
  history: History
  edit: Edit
}

function Plot({ data, metric, history, edit }: PlotProps) {
  const [selected, select] = useState<number>()
  const [hovered, hover] = useState<number>()
  const last = data.length - 1
  const cursor = selected ?? data.findLastIndex((p) => p.value !== undefined)
  const index = hovered ?? cursor
  const current = data[index]
  const previous = data.findLastIndex((d, i) => i < cursor && d.value !== undefined)
  const next = data.findIndex((d, i) => i > cursor && d.value !== undefined)
  const { prior, delta } = history.observations(metric, current.date)
  const labels = [
    ...new Set(
      Array.from({ length: last < 4 ? last + 1 : 5 }, (_, i) =>
        Math.round((i * last) / Math.max(1, Math.min(last, 4))),
      ),
    ),
  ]
  const { y, ticks } = yAxis(data)
  const x = (i: number) => (last ? (100 * i) / last : 50)
  const unit = units(metric)
  const hasAverage = metric === 'weight'
  const digits = (v: number | undefined) => (v === undefined ? '—' : readout(v) + ' ' + unit)
  const description =
    current.date +
    '，' +
    names[metric] +
    ' ' +
    digits(current.value) +
    (hasAverage ? '，7 日均重 ' + fmt(current.average, 2) + ' kg，记录 ' + current.count + ' 次' : '')
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    return box.width ? clamp(Math.round((last * (e.clientX - box.left)) / box.width), 0, last) : cursor
  }
  function pick(index: number) {
    hover(undefined)
    select(index)
  }
  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = {
      ArrowLeft: cursor - 1,
      ArrowRight: cursor + 1,
      ArrowUp: cursor + 1,
      ArrowDown: cursor - 1,
      PageUp: cursor + 7,
      PageDown: cursor - 7,
      Home: 0,
      End: last,
    }
    if (Object.hasOwn(moves, event.key)) {
      event.preventDefault()
      pick(clamp(moves[event.key], 0, last))
    } else if (event.key === 'Escape') pick(data.findLastIndex((p) => p.value !== undefined))
  }
  const marker = (v: number | undefined, color: string) =>
    v !== undefined && <i style={{ top: y(v) + '%', color }} />
  return (
    <>
      <div className={s.values}>
        <span>{current.date}</span>
        <span>
          <i />
          {names[metric]} <b>{digits(current.value)}</b>
        </span>
        {hasAverage && (
          <span className={s.mean}>
            <i />7 日均重 <b>{current.average === undefined ? '—' : fmt(current.average, 2) + ' kg'}</b>
          </span>
        )}
      </div>
      <div className={s.chart}>
        <div className={s.axes} aria-hidden="true">
          {ticks.map((tick, i) => (
            <span key={tick} style={{ top: 25 * i + '%' }}>
              <span>{tick}</span>
            </span>
          ))}
          <div className={s.dates}>
            {labels.map((n, i) => (
              <span
                key={n}
                className={labels.length === 5 && i % 2 ? s.minor : ''}
                style={{ left: x(n) + '%' }}
              >
                {shortDate(data[n].date)}
              </span>
            ))}
          </div>
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label={names[metric] + '趋势，左右方向键逐日查看'}
          aria-valuemin={1}
          aria-valuemax={data.length}
          aria-valuenow={index + 1}
          aria-valuetext={description}
          className={s.plot}
          onKeyDown={keyDown}
          onPointerDown={(e) => {
            e.currentTarget.focus({ preventScroll: true })
            pick(at(e))
          }}
          onPointerMove={(e) => {
            if (e.buttons || e.pointerType !== 'mouse') pick(at(e))
            else hover(at(e))
          }}
          onPointerLeave={() => hover(undefined)}
          onPointerCancel={() => hover(undefined)}
          onBlur={() => hover(undefined)}
        >
          <Series
            color="var(--gold)"
            label={names[metric] + '记录，单位 ' + unit}
            x={x}
            values={data.map((p) => (p.value === undefined ? undefined : y(p.value)))}
          />
          {hasAverage && (
            <Series
              color="var(--blue)"
              label="过去七日已记录晨重的平均值，单位 kg"
              x={x}
              values={data.map((p) => (p.average === undefined ? undefined : y(p.average)))}
            />
          )}
          <span className={s.cursor} aria-hidden="true" style={{ left: x(index) + '%' }}>
            {marker(current.average, 'var(--blue)')}
            {marker(current.value, 'var(--gold)')}
          </span>
        </div>
      </div>
      <div className={s.controls}>
        <div className={s.step}>
          <Button
            className="square"
            variant="ghost"
            disabled={previous < 0}
            aria-label="上一条记录"
            onClick={() => pick(previous)}
          >
            <ChevronLeft />
          </Button>
          <Button
            className="square"
            variant="ghost"
            disabled={next < 0}
            aria-label="下一条记录"
            onClick={() => pick(next)}
          >
            <ChevronRight />
          </Button>
        </div>
        <p className="meta">
          {current.value === undefined
            ? '当天未记录'
            : prior
              ? '较 ' + shortDate(prior.date) + ' ' + change(delta) + ' ' + deltaUnit(metric)
              : '首次记录'}
        </p>
        <Button className="small" variant="outline" onClick={() => edit(data[cursor].date)}>
          <Pencil />
          {data[cursor].value === undefined ? '补记' : '编辑'} {shortDate(data[cursor].date)}
        </Button>
      </div>
    </>
  )
}

export default function Trends({
  metric,
  onChange,
  history,
  edit,
}: {
  metric: Metric
  onChange: (key: Metric) => void
  history: History
  edit: Edit
}) {
  const { brain, mode, date } = useApp()
  const [period, setPeriod] = useState<(typeof periods)[number]['value']>('30')
  const data = brain.series
    .slice(-Number(period))
    .filter((p) => p.date >= (mode === 'demo' ? demoStart : '1900-01-01'))
    .map((point) => {
      const d = history.byDate.get(point.date)
      return {
        date: point.date,
        count: point.count,
        value: d ? valueFor(d, metric) : undefined,
        average: metric === 'weight' ? point.avg : undefined,
      }
    })
  const count = data.filter((d) => d.value !== undefined).length
  const { latest } = history.observations(metric)
  return (
    <Card className={s.card}>
      <Title
        icon={<ChartSpline size={20} />}
        action={
          <select
            className={s.choose}
            aria-label="趋势指标"
            value={metric}
            onChange={(e) => {
              const key = metrics.find((k) => k === e.target.value)
              if (key) onChange(key)
            }}
          >
            {metrics.map((k) => (
              <option key={k} value={k}>
                {names[k]} · {units(k)}
              </option>
            ))}
          </select>
        }
      >
        历史趋势
      </Title>
      <div className={s.options}>
        <Segments label="历史趋势周期" items={periods} value={period} onChange={setPeriod} />
        <span className="meta">
          {data.length} 天内记录 {count} 次
        </span>
      </div>
      {count ? (
        <Plot key={date + metric + period} data={data} metric={metric} history={history} edit={edit} />
      ) : (
        <Empty
          action={
            <Button variant="outline" onClick={() => edit(date)}>
              记录{names[metric]}
            </Button>
          }
        >
          所选时段还没有{names[metric]}记录。
          {latest && (
            <>
              <br />
              上次记录为 {latest.date}，{readout(latest.value)} {units(metric)}。
            </>
          )}
        </Empty>
      )}
      {metric === 'weight' ? (
        <Basis topic="weight" label="均重与速度预警依据" />
      ) : (
        <p className="meta">按实际日期绘制，缺测不连线。点选日期查看读数与前次变化。</p>
      )}
    </Card>
  )
}

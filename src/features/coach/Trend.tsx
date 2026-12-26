import { useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { ChartSpline, ChevronLeft, ChevronRight } from 'lucide-react'
import { clamp, dayLabel, fmt } from '@/lib/time'
import { Button, Card, Empty, Segments, Title } from '@/ui'
import { Related } from './Actions'
import { shortDate, valueLabel, weekSpan } from './review'
import type { Metric, Point, Review } from './review'
import s from './trend.module.css'

const periods = [
  { value: '7', label: '7 天对比' },
  { value: '14', label: '14 天走势' },
] as const
type Period = (typeof periods)[number]['value']

const notes = {
  weight: '按实际晨重取周均值。两周各至少 4 次，才计算周均变化率。',
  waist: '两周各取最后一次测量。首末腰围变化按 14 天内相隔至少 5 天的记录计算。',
  sets: '只计入有记录的直接工作组。只有热身或轻松组的日期记为 0 组。',
  kcal: '只比较记完的日期，未记完的饮食不参与计算。',
  sleep: '按有记录的夜晚求平均，未记的夜晚不作 0 小时。',
  pain: '取已记录部位中的最高不适分，满分 10。未填部位不代表无痛。',
  steps: '只按有记录的天数求平均，包含明确填入的 0 步。',
  score: '按每天当时可用的记录重算。缺少恢复记录且未触发暂停时保留空白。',
}

function axis(values: number[], metric: Metric) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const resolution = 10 ** -metric.digits
  const raw = Math.max(resolution, (max - min) / 3)
  const scale = Math.pow(10, Math.floor(Math.log10(raw)))
  const step = Math.max(resolution, Math.ceil(raw / scale) * scale)
  const limit = metric.key === 'pain' ? 10 : metric.key === 'score' ? 100 : undefined
  const span = step * 4
  const base = Math.floor(min / step) * step
  const low = Math.max(0, Math.min(max - base < 3 * step ? base - step : base, (limit ?? Infinity) - span))
  const high = Math.min(limit ?? Infinity, low + span)
  const labels = Array.from({ length: 5 }, (_, i) => high - ((high - low) * i) / 4)
  const digits = labels.some((v) => Math.abs(v - Math.round(v * 10) / 10) > 0.00001)
    ? 2
    : labels.some((v) => Math.abs(v - Math.round(v)) > 0.00001)
      ? 1
      : 0
  return { labels, digits, top: (v: number) => (100 * (high - v)) / (high - low) }
}

function dayValue(m: Metric, p: Point) {
  if (m.key === 'kcal' && p.isPartial) return '未记完'
  return valueLabel(p[m.key], m.unit, m.key === 'score' ? 0 : m.digits)
}

function Curve({ metric, points, period }: { metric: Metric; points: Point[]; period: Period }) {
  const overlay = period === '7'
  const last = overlay ? 6 : 13
  const key = metric.key
  const [index, pick] = useState(last)
  const [hover, peek] = useState<number>()
  const active = hover ?? index
  const values = points.map((d) => d[key]).filter((v) => v !== undefined)
  if (!values.length)
    return (
      <Empty action={<Related to={metric.to} main />}>
        近 14 天还没有{key === 'kcal' ? '完整饮食' : metric.name}记录。
      </Empty>
    )
  const { labels, digits, top } = axis(values, metric)
  const x = (i: number) => (100 * (overlay ? i % 7 : i)) / last
  const cursor = (i: number) => (overlay ? i % 7 === active : i === active)
  const path = (start: number) => {
    let result = ''
    let connected = false
    for (let i = start; i < start + 7; i++) {
      const value = points[i][key]
      if (value !== undefined) result += (connected ? ' L' : ' M') + x(i) + ' ' + top(value)
      connected = value !== undefined
    }
    return result
  }
  const ticks = overlay ? [0, 1, 2, 3, 4, 5, 6] : [0, 3, 6, 10, 13]
  const selected = overlay ? [points[active], points[active + 7]] : [points[active]]
  const describe = selected
    .map((p) => dayLabel(p.date) + ' ' + metric.name + ' ' + dayValue(metric, p))
    .join('，')
  const choose = (i: number) => {
    peek(undefined)
    pick(clamp(i, 0, last))
  }
  const pointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (!rect.width) return
    const i = clamp(Math.round((last * (e.clientX - rect.left)) / rect.width), 0, last)
    if (e.type === 'pointerdown' || e.pointerType !== 'mouse' || e.buttons) choose(i)
    else peek(i)
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const next: Record<string, number> = {
      ArrowLeft: active - 1,
      ArrowDown: active - 1,
      ArrowRight: active + 1,
      ArrowUp: active + 1,
      Home: 0,
      End: last,
    }
    if (!Object.hasOwn(next, e.key)) return
    e.preventDefault()
    choose(next[e.key])
  }
  const a = points[6][key]
  const b = points[7][key]
  return (
    <>
      <div className={s.plot} data-no-terms="">
        <div className={s.ticks} aria-hidden="true">
          {labels.map((v, i) => (
            <span key={i}>{fmt(v, digits)}</span>
          ))}
        </div>
        <div
          className={s.area}
          role="slider"
          tabIndex={0}
          aria-label={metric.name + '趋势，左右方向键逐日查看'}
          aria-valuemin={1}
          aria-valuemax={last + 1}
          aria-valuenow={active + 1}
          aria-valuetext={describe}
          onPointerDown={pointer}
          onPointerMove={pointer}
          onPointerLeave={() => peek(undefined)}
          onPointerCancel={() => peek(undefined)}
          onKeyDown={onKey}
        >
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            role="img"
            aria-label={metric.name + '，单位 ' + metric.unit + '。前 7 天对照近 7 天，空缺处断开。'}
            fill="none"
          >
            {labels.map((_, i) => (
              <path
                key={i}
                d={'M0 ' + i * 25 + ' H100'}
                stroke="var(--border)"
                strokeDasharray="3 4"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {!overlay && a !== undefined && b !== undefined && (
              <path
                d={'M' + x(6) + ' ' + top(a) + ' L' + x(7) + ' ' + top(b)}
                stroke="var(--muted)"
                strokeDasharray="3 3"
                vectorEffect="non-scaling-stroke"
              />
            )}
            {[0, 7].map((start) => (
              <path
                key={start}
                d={path(start)}
                stroke={start ? 'var(--gold)' : 'var(--blue)'}
                vectorEffect="non-scaling-stroke"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
            ))}
          </svg>
          <span className={s.cross} style={{ left: x(active) + '%' }} aria-hidden="true" />
          {points.map((p, i) => {
            const value = p[key]
            return value === undefined ? null : (
              <i
                key={p.date}
                className={s.dot}
                data-prior={i < 7}
                data-active={cursor(i)}
                style={{ left: x(i) + '%', top: top(value) + '%' }}
                aria-hidden="true"
              />
            )
          })}
          <div className={s.dates} aria-hidden="true">
            {ticks.map((i) => (
              <span key={i} style={{ left: x(i) + '%' }}>
                {overlay ? '周' + dayLabel(points[i].date).slice(-1) : shortDate(points[i].date)}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className={s.cursor}>
        <Button variant="ghost" aria-label="前一天数据" disabled={!index} onClick={() => choose(index - 1)}>
          <ChevronLeft />
        </Button>
        <div aria-live="polite">
          {selected.map((p) => (
            <span key={p.date} data-prior={p.date < points[7].date}>
              {shortDate(p.date)} <b>{dayValue(metric, p)}</b>
            </span>
          ))}
        </div>
        <Button
          variant="ghost"
          aria-label="后一天数据"
          disabled={index === last}
          onClick={() => choose(index + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
    </>
  )
}

function Samples({
  points,
  metric,
  active,
  select,
}: {
  points: Point[]
  metric: Metric
  active: boolean
  select: () => void
}) {
  const counts = [points.slice(0, 7), points.slice(7)].map(
    (days) => days.filter((d) => d[metric.key] !== undefined).length,
  )
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={select}
      aria-label={metric.name + '，前 7 天已记录 ' + counts[0] + ' 天，近 7 天已记录 ' + counts[1] + ' 天'}
    >
      <span>{metric.name}</span>
      {[0, 1].map((w) => (
        <span key={w} data-prior={!w}>
          <b>{counts[w]}</b>
          <span aria-hidden="true">
            {points.slice(w * 7, w * 7 + 7).map((p) => (
              <i
                key={p.date}
                data-on={p[metric.key] !== undefined}
                data-partial={metric.key === 'kcal' && p.isPartial}
              />
            ))}
          </span>
        </span>
      ))}
    </button>
  )
}

export function Trend({ r }: { r: Review }) {
  const [period, change] = useState<Period>('14')
  const [key, setKey] = useState(
    () => r.series.find((m) => m.current !== undefined || m.prior !== undefined)?.key ?? 'weight',
  )
  const metric = r.series.find((m) => m.key === key) ?? r.series[0]
  return (
    <Card className={s.trend}>
      <div className={s.chart}>
        <Title
          icon={<ChartSpline size={20} />}
          action={<Segments label="趋势周期" value={period} items={periods} onChange={change} />}
        >
          两周变化
        </Title>
        <div className={s.select}>
          <select
            value={metric.key}
            aria-label="趋势指标"
            onChange={(e) => {
              const m = r.series.find((m) => m.key === e.target.value)
              if (m) setKey(m.key)
            }}
          >
            {r.series.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}（{m.unit}）
              </option>
            ))}
          </select>
        </div>
        <h3>
          {metric.label} <small>· {metric.unit}</small>
        </h3>
        <div className={s.legend}>
          {[true, false].map((prev) => (
            <div key={String(prev)} data-prior={prev}>
              <span>{weekSpan(prev ? r.previousEnd : r.end)}</span>
              <strong className="figure">{fmt(prev ? metric.prior : metric.current, metric.digits)}</strong>
            </div>
          ))}
        </div>
        <Curve key={key + period} metric={metric} points={r.points} period={period} />
        <p className="meta">{notes[key]}</p>
      </div>
      <div className={s.coverage}>
        <div className={s.heading}>
          <h3>数据覆盖</h3>
          <small>点选指标查看走势</small>
        </div>
        <div className={s.key}>
          <span>记录天数</span>
          <span>前 7 天</span>
          <span>近 7 天</span>
        </div>
        <div className={s.samples} role="group" aria-label="切换趋势指标">
          {r.series.map((m) => (
            <Samples
              key={m.key}
              points={r.points}
              metric={m}
              active={m.key === metric.key}
              select={() => setKey(m.key)}
            />
          ))}
        </div>
        <p className="meta">
          每格代表一天，空格为缺测。{r.missingMeals > 0 && '近 7 天有 ' + r.missingMeals + ' 天饮食未记完。'}
        </p>
      </div>
    </Card>
  )
}

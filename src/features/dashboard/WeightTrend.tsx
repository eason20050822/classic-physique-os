import { useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { AlertTriangle, Plus } from 'lucide-react'
import { clamp, dayLabel, fmt, signed } from '@/lib/time'
import { useApp } from '@/state'
import { openQuickLog } from '@/state/overlays'
import type { WeightPoint } from '@/types'
import { Button, Card, Empty, Gloss, Science, Segments, Title } from '@/ui'
import { axisFor, SeriesLine } from './Line'
import styles from './charts.module.css'

const periods = [
  { value: '7', label: '7 天' },
  { value: '30', label: '30 天' },
  { value: '112', label: '16 周' },
] as const

const label = (date: string) => date.slice(5).replace('-', '/')
const kg = (v: number | undefined, n = 1) => (v === undefined ? '—' : fmt(v, n) + ' kg')
const describe = (v: WeightPoint) =>
  dayLabel(v.date) +
  '，晨重 ' +
  kg(v.weight) +
  '，7 日均重 ' +
  kg(v.avg, 2) +
  '，7 天内记录 ' +
  v.count +
  ' 次'

function Plot({ data }: { data: WeightPoint[] }) {
  const [active, setActive] = useState<number>()
  const scale = axisFor(data)
  if (!scale) return null
  const last = data.length - 1
  const cursor = active ?? last
  const p = data[cursor]
  const y = scale.y
  const tickPrecision = scale.ticks.some((t) => t % 1) ? 1 : 0
  const x = (i: number) => (100 * i) / last + '%'
  const labels = Array.from({ length: 7 }, (_, i) => Math.round((last * i) / 6))
  const marker = (value: number | undefined, color: string) =>
    value !== undefined && <span className={styles.marker} style={{ color, top: y(value) + '%' }} />
  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (!rect.width) return
    setActive(clamp(Math.round((last * (e.clientX - rect.left)) / rect.width), 0, last))
  }
  const keyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      setActive(undefined)
      return
    }
    const next: Record<string, number> = {
      ArrowLeft: cursor - 1,
      ArrowRight: cursor + 1,
      ArrowDown: cursor - 1,
      ArrowUp: cursor + 1,
      PageUp: cursor + 7,
      PageDown: cursor - 7,
      Home: 0,
      End: last,
    }
    if (!Object.hasOwn(next, e.key)) return
    e.preventDefault()
    setActive(clamp(next[e.key], 0, last))
  }
  const weights = data.map((d) => (d.weight === undefined ? undefined : y(d.weight)))
  const rolling = data.map((d) => (d.avg === undefined ? undefined : y(d.avg)))

  return (
    <div className={styles.graph}>
      <div className={styles.axes} aria-hidden="true">
        {scale.ticks.map((tick) => (
          <span key={tick} className={styles.gridline} style={{ top: y(tick) + '%' }}>
            <span>{fmt(tick, tickPrecision)}</span>
          </span>
        ))}
        <div className={styles.dates}>
          {labels.map((i) => (
            <span key={i} style={{ left: x(i) }}>
              {label(data[i].date)}
            </span>
          ))}
        </div>
      </div>
      <div
        className={styles.plot}
        data-no-terms=""
        role="slider"
        tabIndex={0}
        aria-label="体重趋势，左右方向键逐日查看"
        aria-valuemin={1}
        aria-valuemax={data.length}
        aria-valuenow={cursor + 1}
        aria-valuetext={describe(p)}
        onFocus={() => setActive((i) => i ?? last)}
        onBlur={() => setActive(undefined)}
        onKeyDown={keyDown}
        onPointerDown={(e) => {
          e.currentTarget.focus({ preventScroll: true })
          pick(e)
        }}
        onPointerMove={pick}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') setActive(undefined)
        }}
        onPointerCancel={() => setActive(undefined)}
      >
        <span className={styles.morning}>
          <SeriesLine ys={weights} fill label="每日晨重，单位为千克" />
        </span>
        <span className={styles.rolling}>
          <SeriesLine ys={rolling} label="7 日移动均重，单位为千克" />
        </span>
        {active !== undefined && (
          <>
            <span aria-hidden="true" className={styles.crosshair} style={{ left: x(cursor) }}>
              {marker(p.weight, 'var(--gold)')}
              {marker(p.avg, 'var(--blue)')}
            </span>
            <span
              aria-hidden="true"
              className={styles.tooltip}
              style={cursor <= last / 2 ? { right: 0 } : { left: 0 }}
            >
              <strong>{dayLabel(p.date)}</strong>
              <span>
                晨重 <b className="gold">{kg(p.weight)}</b>
              </span>
              <span>
                7 日均重 <b className={styles.rolling}>{kg(p.avg, 2)}</b>
              </span>
              <span className="meta">近 7 天记录 {p.count} 次</span>
            </span>
          </>
        )}
      </div>
    </div>
  )
}

export function WeightTrend() {
  const { brain } = useApp()
  const [period, setPeriod] = useState<(typeof periods)[number]['value']>('30')
  const data = brain.series.slice(-Number(period))
  const latest = data[data.length - 1]
  const warning = brain.alerts.find((a) => a.key === 'fast')
  const recorded = data.filter((p) => p.weight !== undefined).length
  return (
    <Card className={styles.trend}>
      <Title action={<Segments label="体重趋势周期" items={periods} value={period} onChange={setPeriod} />}>
        体重趋势
      </Title>
      {recorded ? (
        <>
          <div className={styles.legend}>
            <span>
              <i className={styles.morning} />
              晨重 <b>{kg(latest.weight)}</b>
            </span>
            <span>
              <i className={styles.rolling} />7 日均重 <b>{kg(latest.avg, 2)}</b>
            </span>
            {brain.rate !== undefined && (
              <span className={styles.rate}>
                均重较上周 <b className={warning ? 'gold' : ''}>{signed(brain.rate, 2)}%</b>
              </span>
            )}
          </div>
          <Plot key={period} data={data} />
          {recorded !== data.length && (
            <div className={styles.coverage}>
              <span>
                近 {period} 天记录 {recorded} 次，均重仅计已记录日
              </span>
              {latest.weight === undefined && (
                <Button className="small" variant="outline" onClick={openQuickLog}>
                  记录晨重
                </Button>
              )}
            </div>
          )}
        </>
      ) : (
        <Empty
          action={
            <Button variant="outline" onClick={openQuickLog}>
              <Plus size={17} />
              记录晨重
            </Button>
          }
        >
          近 {period} 天还没有晨重记录。
          <br />
          从起床后的第一次称重开始。
        </Empty>
      )}
      {warning && (
        <article className={styles.warning}>
          <h3>
            <AlertTriangle size={17} />
            {warning.title}
          </h3>
          <p>
            <Gloss>{warning.simple}</Gloss>
          </p>
          <Science>
            <Gloss>{warning.science}</Gloss>
          </Science>
        </article>
      )}
    </Card>
  )
}

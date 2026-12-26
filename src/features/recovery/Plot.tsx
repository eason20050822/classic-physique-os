import { useState } from 'react'
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { clamp, dayLabel } from '@/lib/time'
import { Button } from '@/ui'
import { integer, shortDate } from './model'
import s from './trends.module.css'

export type Series = {
  title: string
  color: string
  negative?: string
  values: (number | undefined)[]
}

function scaleFor(series: Series[]) {
  const values = series.flatMap((line) => line.values).filter((v): v is number => v !== undefined)
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  const raw = Math.max(1, (hi - lo) / 4)
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const step = Math.ceil(raw / magnitude) * magnitude
  const low = Math.floor(lo / step)
  const high = lo || hi ? Math.ceil(hi / step) : 1
  const ticks = Array.from({ length: high - low + 1 }, (_, i) => (i + low) * step)
  const y = (v: number) => 9 + (128 * (high - v / step)) / (high - low)
  return { ticks, y, empty: !values.length }
}

interface ChartProps {
  title: string
  unit: string
  series: Series[]
  dates: string[]
  emptyText: string
  children: (index: number) => ReactNode
}

export function Plot({ title, unit, series, dates, children, emptyText }: ChartProps) {
  const last = dates.length - 1
  const [pinned, pin] = useState(last)
  const [preview, hover] = useState<number>()
  const cursor = clamp(preview ?? pinned, 0, last)
  const { ticks, y, empty } = scaleFor(series)
  const zero = y(0)
  const slot = 100 / dates.length
  const box = Math.min(9, slot * 0.64)
  const width = box / series.length
  const gaps = Math.min(3, last)
  const labels = Array.from({ length: gaps + 1 }, (_, i) => (gaps ? Math.round((last * i) / gaps) : 0))
  const valueLabel = (i: number) =>
    dayLabel(dates[i]) +
    '，' +
    series
      .map(({ title, values }) => title + (values[i] === undefined ? '未记' : integer(values[i]) + unit))
      .join('，')
  const locate = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return rect.width
      ? clamp(Math.floor(((e.clientX - rect.left) / rect.width) * dates.length), 0, last)
      : last
  }
  const choose = (index: number) => {
    hover(undefined)
    pin(clamp(index, 0, last))
  }
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, number> = {
      ArrowLeft: cursor - 1,
      ArrowDown: cursor - 1,
      ArrowRight: cursor + 1,
      ArrowUp: cursor + 1,
      Home: 0,
      End: last,
      PageUp: cursor + 7,
      PageDown: cursor - 7,
      Escape: last,
    }
    if (!Object.hasOwn(steps, e.key)) return
    e.preventDefault()
    choose(steps[e.key])
  }
  return (
    <div>
      {empty ? (
        <p className={s.noData}>{emptyText}</p>
      ) : (
        <div
          className={s.chart}
          style={{ marginLeft: Math.max(...ticks.map((n) => integer(n).length)) * 8 + 13 }}
          data-no-terms=""
          tabIndex={0}
          role="slider"
          aria-label={title + '，用方向键逐日查看'}
          aria-valuemin={1}
          aria-valuemax={dates.length}
          aria-valuenow={cursor + 1}
          aria-valuetext={valueLabel(cursor)}
          onKeyDown={move}
          onPointerDown={(e) => choose(locate(e))}
          onPointerMove={(e) => {
            if (e.buttons === 1) choose(locate(e))
            else if (e.pointerType === 'mouse') hover(locate(e))
          }}
          onPointerLeave={() => hover(undefined)}
          onPointerCancel={() => hover(undefined)}
        >
          {ticks.map((n) => (
            <span className={s.tick} key={n} style={{ top: y(n) }}>
              {integer(n)}
            </span>
          ))}
          <svg
            role="img"
            aria-label={title + '，单位' + unit + '。' + valueLabel(cursor)}
            width="100%"
            height={148}
            fill="none"
          >
            <rect
              x={cursor * slot + '%'}
              width={slot + '%'}
              y={0}
              height={146}
              rx={5}
              fill="var(--surface)"
            />
            {ticks.map((n) => (
              <line
                key={n}
                x1={0}
                x2="100%"
                y1={y(n)}
                y2={y(n)}
                stroke={n === 0 ? '#646772' : 'var(--border)'}
                strokeDasharray={n === 0 ? 'none' : '3 4'}
              />
            ))}
            {series.map((line, k) =>
              line.values.map((v, i) => {
                const left = (i + 0.5) * slot - box / 2 + k * width
                const color = v !== undefined && v < 0 && line.negative ? line.negative : line.color
                const x = left + width * 0.06
                if (v === undefined)
                  return (
                    <line
                      key={line.title + i}
                      x1={x + width * 0.22 + '%'}
                      x2={x + width * 0.66 + '%'}
                      y1={zero - 6}
                      y2={zero - 6}
                      stroke="var(--dim)"
                      strokeWidth={1.5}
                      strokeLinecap="round"
                    />
                  )
                const bottom = y(v)
                return (
                  <rect
                    key={line.title + i}
                    x={x + '%'}
                    width={width * 0.88 + '%'}
                    y={Math.min(zero, bottom) - (v === 0 ? 1 : 0)}
                    height={Math.max(2, Math.abs(bottom - zero))}
                    rx={3}
                    fill={color}
                    fillOpacity={cursor === i ? 1 : 0.66}
                  />
                )
              }),
            )}
          </svg>
          {labels.map((i) => (
            <span key={i} className={s.axis} style={{ left: (i + 0.5) * slot + '%' }}>
              {shortDate(dates[i])}
            </span>
          ))}
        </div>
      )}
      <div className={s.readout}>
        <Button
          variant="ghost"
          className="square"
          aria-label={title + '前一天'}
          disabled={cursor === 0}
          onClick={() => choose(cursor - 1)}
        >
          <ChevronLeft />
        </Button>
        <span>{dayLabel(dates[cursor])}</span>
        <Button
          variant="ghost"
          className="square"
          aria-label={title + '后一天'}
          disabled={cursor === last}
          onClick={() => choose(cursor + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
      {children(cursor)}
    </div>
  )
}

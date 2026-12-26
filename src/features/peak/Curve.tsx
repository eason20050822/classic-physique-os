import { useId, useState } from 'react'
import { round } from '@/lib/time'
import { countdown, numberText, shortDate } from './records'
import type { CalendarDay, Metric } from './records'
import s from './week.module.css'

function scaleFor(values: number[], digits: number) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = Math.max(max - min, max * 0.08, 4 / 10 ** digits)
  const rough = span / 3
  const base = 10 ** Math.floor(Math.log10(rough))
  const step = base * ([1, 2, 2.5, 5, 10].find((n) => n * base >= rough) ?? 10)
  const first = Math.max(0, Math.floor((min - span * 0.12) / step))
  const last = Math.max(first + 2, Math.ceil((max + span * 0.12) / step))
  const ticks = Array.from({ length: last - first + 1 }, (_, i) => round((last - i) * step, 4))
  const y = (value: number) => ((last * step - value) / ((last - first) * step)) * 100
  return { ticks, y }
}

export default function Curve({
  entries,
  selected,
  metric,
  choose,
}: {
  entries: CalendarDay[]
  selected: CalendarDay
  metric: Metric
  choose: (value: number) => void
}) {
  const [hover, setHover] = useState<number>()
  const fill = useId()
  const { name, key, unit, digits } = metric
  const focus = entries.find((item) => item.offset === hover) ?? selected
  const planned = entries.map((item) => item[key])
  const actual = entries.map((item) => item.actual?.[key])
  const readings = actual.filter((n) => n !== undefined)
  const { ticks, y } = scaleFor([...planned, ...readings], digits)
  const x = (i: number) => ((i + 0.5) / entries.length) * 100
  const planPoints = planned.map((n, i) => x(i) + ',' + y(n)).join(' ')
  const summary = (entry: CalendarDay) => {
    const read = entry.actual?.[key]
    const status =
      entry.difference > 0
        ? '仅规划'
        : read === undefined
          ? '暂无实测'
          : '实测 ' + numberText(read, digits) + unit
    return (
      countdown(entry.offset) + '，' + entry.date + '，' + name + '规划 ' + entry[key] + unit + '，' + status
    )
  }
  return (
    <div className={s.chart} data-no-terms="">
      <div className={s.legend}>
        <strong>{shortDate(focus.date)}</strong>
        <span className={s.targetLegend}>
          <i />
          {key === 'sodium' || key === 'potassium' || key === 'water' ? '参考' : '规划'}
          <b>{focus[key]}</b> {unit}
        </span>
        <span className={s.actualLegend}>
          <i />
          实测 <b>{numberText(focus.actual?.[key], digits)}</b>
          {focus.actual?.[key] !== undefined && ' ' + unit}
        </span>
      </div>
      <div className={s.coordinates}>
        <div className={s.scale} aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick} style={{ top: y(tick) + '%' }}>
              {tick}
            </span>
          ))}
        </div>
        <div className={s.plot}>
          <svg
            className={s.drawing}
            width="100%"
            height="100%"
            role="img"
            aria-label={
              name +
              '八日规划与实测曲线，单位' +
              unit +
              '，有实测的天数 ' +
              readings.length +
              '。' +
              summary(selected)
            }
          >
            <defs>
              <linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="var(--gold)" stopOpacity=".15" />
                <stop offset="100%" stopColor="var(--gold)" stopOpacity=".01" />
              </linearGradient>
            </defs>
            {ticks.map((n) => (
              <line
                key={n}
                x1="0"
                x2="100%"
                y1={y(n) + '%'}
                y2={y(n) + '%'}
                stroke="var(--border)"
                strokeDasharray="3 4"
              />
            ))}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              width="100%"
              height="100%"
              overflow="visible"
            >
              <polygon
                fill={'url(#' + fill + ')'}
                points={x(0) + ',100 ' + planPoints + ' ' + x(entries.length - 1) + ',100'}
              />
              <polyline
                points={planPoints}
                stroke="var(--gold)"
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
                fill="none"
                strokeLinejoin="round"
              />
            </svg>
            {entries.map((entry, i) => {
              const px = x(i) + '%'
              const value = actual[i]
              const previous = actual[i - 1]
              const active = entry === focus
              return (
                <g key={entry.date}>
                  {active && (
                    <line
                      x1={px}
                      x2={px}
                      y1="0"
                      y2="100%"
                      stroke="var(--gold)"
                      strokeOpacity=".5"
                      strokeDasharray="3 3"
                    />
                  )}
                  {value !== undefined && previous !== undefined && (
                    <line
                      x1={x(i - 1) + '%'}
                      x2={px}
                      y1={y(previous) + '%'}
                      y2={y(value) + '%'}
                      stroke="var(--blue)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  )}
                  <circle
                    cx={px}
                    cy={y(planned[i]) + '%'}
                    r={active ? 5 : 3.5}
                    strokeWidth="2"
                    stroke="var(--gold)"
                    fill={active ? 'var(--gold)' : 'var(--panel)'}
                  />
                  {value !== undefined && (
                    <circle
                      cx={px}
                      cy={y(value) + '%'}
                      r={active ? 4.5 : 3.5}
                      stroke="var(--panel)"
                      strokeWidth="1"
                      fill="var(--blue)"
                    />
                  )}
                </g>
              )
            })}
          </svg>
          <div
            className={s.capture}
            role="group"
            aria-label="选择日期查看计划"
            onMouseLeave={() => setHover(undefined)}
          >
            {entries.map((entry) => (
              <button
                key={entry.date}
                type="button"
                aria-pressed={entry === selected}
                aria-label={summary(entry)}
                onPointerEnter={(event) => {
                  if (event.pointerType === 'mouse') setHover(entry.offset)
                }}
                onClick={() => {
                  setHover(undefined)
                  choose(entry.offset)
                }}
              >
                <span>
                  <b>{countdown(entry.offset)}</b>
                  <small>{shortDate(entry.date)}</small>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

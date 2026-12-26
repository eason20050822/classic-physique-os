import { useId } from 'react'
import type { WeightPoint } from '@/types'
import { round } from '@/lib/time'
import styles from './charts.module.css'

type Point = { x: number; y: number }
type Sample = number | undefined

// A missing day ends the line. Preserve the original calendar spacing of the next point.
function runs(ys: Sample[]) {
  const groups: Point[][] = []
  ys.forEach((y, i) => {
    if (y === undefined) return
    if (ys[i - 1] === undefined) groups.push([])
    groups[groups.length - 1].push({ x: (100 * i) / Math.max(ys.length - 1, 1), y })
  })
  return groups
}

// Use the smaller adjacent slope at each knot, flattening the tangent at local extrema.
// Daily samples are equally spaced and the curve stays between neighboring readings.
function curve(points: Point[]) {
  const slope = points.map((p, i) => {
    const a = p.y - (points[i - 1]?.y ?? p.y)
    const b = (points[i + 1]?.y ?? p.y) - p.y
    if (i === 0) return b
    if (i === points.length - 1) return a
    return a * b > 0 ? Math.sign(a) * Math.min(Math.abs(a), Math.abs(b)) : 0
  })
  let path = 'M' + points[0].x + ',' + points[0].y
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1],
      q = points[i]
    const dx = (q.x - p.x) / 3
    path += 'C' + [p.x + dx, p.y + slope[i - 1] / 3, q.x - dx, q.y - slope[i] / 3, q.x, q.y].join(' ')
  }
  return path
}

export function SeriesLine({
  ys,
  fill = false,
  mini = false,
  label,
}: {
  ys: Sample[]
  fill?: boolean
  mini?: boolean
  label?: string
}) {
  const id = useId()
  const groups = runs(ys)
  return (
    <>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden={!label}
        aria-label={label}
        className={styles.line}
      >
        {fill && (
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="currentColor" stopOpacity={mini ? 0.21 : 0.17} />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
        )}
        {groups.map((points) => {
          if (points.length < 2) return null
          const d = curve(points)
          const first = points[0]
          return (
            <g key={first.x}>
              {fill && <path d={d + 'V100H' + first.x + 'Z'} fill={'url(#' + id + ')'} />}
              <path
                d={d}
                fill="none"
                stroke="currentColor"
                strokeWidth={mini ? 1.75 : fill ? 2.35 : 1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </g>
          )
        })}
      </svg>
      {groups.map((points) => {
        const last = points[points.length - 1]
        if (points.length > 1 && last.x !== 100) return null
        return (
          <span
            key={last.x}
            aria-hidden="true"
            className={mini ? styles.tip : styles.point}
            style={{ left: last.x + '%', top: last.y + '%' }}
          />
        )
      })}
    </>
  )
}

export function Sparkline({ values }: { values: Sample[] }) {
  const seen = values.filter((n) => n !== undefined)
  if (seen.length < 2) return null
  const low = Math.min(...seen),
    range = Math.max(...seen) - low
  const ys = values.map((n) => (n === undefined ? undefined : range ? 84 - ((n - low) * 72) / range : 48))
  return (
    <span className={styles.spark} aria-hidden="true">
      <SeriesLine ys={ys} fill mini />
    </span>
  )
}

export function axisFor(data: WeightPoint[]) {
  const values = data.flatMap((d) => [d.weight, d.avg]).filter((v) => v !== undefined)
  if (!values.length) return null
  const low = Math.min(...values),
    high = Math.max(...values)
  const step =
    [0.2, 0.3, 0.5, 1, 2, 3, 5, 10, 20, 25, 50, 100].find((s) => s * 5 >= round(high - low, 5)) ?? 100
  const first = Math.floor(round(low / step, 5))
  const last = Math.ceil(round(high / step, 5))
  const bottom = first - Math.max(0, Math.floor((4 - (last - first)) / 2))
  const top = Math.max(last, bottom + 4)
  const ticks = Array.from({ length: top - bottom + 1 }, (_, i) => round((top - i) * step))
  const y = (value: number) => (100 * (ticks[0] - value)) / (ticks[0] - ticks[ticks.length - 1])
  return { ticks, y }
}

import { addDays, clamp, diffDays } from '@/lib/time'
import type { Day, LabKey } from '@/types'

export const windows = [
  { value: '30', label: '30 天' },
  { value: '90', label: '90 天' },
  { value: 'all', label: '全部' },
] as const
export type WindowKey = (typeof windows)[number]['value']

export function windowStart(date: string, period: WindowKey) {
  return period === 'all' ? undefined : addDays(date, 1 - Number(period))
}

export function samples(days: Day[], key: LabKey, from?: string) {
  return days.flatMap((day) => {
    const value = day.health?.[key]
    return value === undefined || (from && day.date < from) ? [] : [{ day, value }]
  })
}

export type Sample = ReturnType<typeof samples>[number]

export function change(value: number, previous: number) {
  if (value === previous) return '持平'
  const delta = Number((value - previous).toPrecision(6))
  return delta > 0 ? '+' + delta : String(delta).replace('-', '−')
}

function scale(data: Sample[]) {
  const values = data.map((p) => p.value)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const span = Math.max(high - low || high * 0.08, 0.01)
  const order = 10 ** Math.floor(Math.log10(span / 3))
  const step = ([1, 2, 2.5, 5, 10].find((factor) => factor * order * 3 >= span) ?? 10) * order
  const bottom = Math.max(0, Math.round((low + high) / (2 * step)) - 2) * step
  const top = bottom + 4 * step
  const y = (value: number) => clamp((100 * (top - value)) / (4 * step), 0, 100)
  const ticks = Array.from({ length: 5 }, (_, i) => Number((top - step * i).toPrecision(8)))
  return { ticks, y }
}

export function plotSeries(data: Sample[], from: string, through: string) {
  const { ticks, y } = scale(data)
  const length = diffDays(through, from)
  const x = (day: number) => (length ? (day * 100) / length : 50)
  const n = Math.min(4, length)
  const dates = Array.from({ length: n + 1 }, (_, i) => {
    const day = n ? Math.round((i * length) / n) : 0
    return { left: x(day), date: addDays(from, day) }
  })
  const points = data.map((sample) => {
    const day = diffDays(sample.day.date, from)
    return { day, left: x(day), top: y(sample.value) }
  })
  const solid: string[] = [],
    dashed: string[] = []
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i]
    const line = b.day - a.day > 1 ? dashed : solid
    line.push('M' + a.left + ' ' + a.top + ' L' + b.left + ' ' + b.top)
  }
  return { points, dates, ticks, solid: solid.join(' '), dashed: dashed.join(' ') }
}

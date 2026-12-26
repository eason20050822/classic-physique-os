import { measureLabels, heightCuts } from '@/lib/physique'
import { fmt, round, signed, normalized } from '@/lib/time'
import { measurements } from '@/types'
import type { Day, Measurements } from '@/types'

export type Measure = keyof Measurements
export const metrics = ['weight', 'bodyFat', ...measurements] as const
export type Metric = (typeof metrics)[number]
export const names = { ...measureLabels, weight: '晨重', bodyFat: '体脂估值' }
export const fieldName = (key: Measure) =>
  key === 'shoulderWidth' ? '肩宽（肩峰直线）' : key === 'shoulders' ? '肩围（绕一圈）' : names[key]
export const units = (key: Metric) => (key === 'weight' ? 'kg' : key === 'bodyFat' ? '%' : 'cm')
export const deltaUnit = (key: Metric) => (key === 'bodyFat' ? '个百分点' : units(key))
export const shortDate = (date: string) => date.slice(5).replace('-', '/')
export const precision = (value: number | undefined) =>
  value !== undefined && round(value) !== round(value, 2) ? 2 : 1
export const readout = (value: number | undefined) => fmt(value, precision(value))
export function gapMessage(value: number, limit: number) {
  const diff = normalized(value - limit)
  if (diff === 0) return '与上限相同'
  const amount = Math.abs(diff) < 0.01 ? '不足 0.01' : readout(Math.abs(diff))
  return (diff > 0 ? '高于上限 ' : '低于上限 ') + amount + ' kg'
}
export const change = (delta: number | undefined) =>
  delta === undefined ? '—' : signed(round(delta, 2), precision(delta))

export function valueFor(day: Day, key: Metric) {
  return key === 'weight' || key === 'bodyFat' ? day[key] : day.measurements?.[key]
}

export type Sample = { date: string; value: number }
export type History = ReturnType<typeof historyUntil>

// Keep the two most recent observations of each field separately. Recording one
// circumference on a later date does not re-date the other six.
export function historyUntil(days: Day[], date: string) {
  const history = days.filter((d) => d.date <= date).sort((a, b) => a.date.localeCompare(b.date))
  const byDate = new Map(history.map((day) => [day.date, day]))
  function observations(key: Metric, through = date) {
    const observations: Sample[] = []
    for (let i = history.length - 1; i >= 0 && observations.length < 2; i--) {
      const day = history[i]
      if (day.date > through) continue
      const value = valueFor(day, key)
      if (value !== undefined) observations.push({ date: day.date, value })
    }
    const [latest, prior] = observations
    return {
      latest: observations.length ? latest : undefined,
      prior: observations.length > 1 ? prior : undefined,
      delta: prior ? latest.value - prior.value : undefined,
    }
  }
  return { byDate, observations }
}

export function comparison(history: History, targets: Required<Measurements>) {
  return measurements.map((key) => {
    const { latest, prior, delta } = history.observations(key)
    const target = targets[key]
    return {
      key,
      target,
      latest,
      prior,
      delta,
      difference: latest && Number.isFinite(target) ? normalized(latest.value - target) : undefined,
      ratio: latest && Number.isFinite(target) && target > 0 ? latest.value / target : undefined,
    }
  })
}
export type Reading = ReturnType<typeof comparison>[number]

// Endpoints belong to the lower height class, including the last boundary.
export function heightBand(height: number) {
  const index = heightCuts.findIndex((cut) => height <= cut)
  return bandName(index === -1 ? heightCuts.length : index)
}
export function bandName(index: number) {
  if (index === 0) return '≤ ' + fmt(heightCuts[0])
  if (index === heightCuts.length) return '> ' + fmt(heightCuts[index - 1])
  return '> ' + fmt(heightCuts[index - 1]) + ' 至 ≤ ' + fmt(heightCuts[index])
}

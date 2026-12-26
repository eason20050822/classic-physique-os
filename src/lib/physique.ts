import { MeasurementSchema, measurements } from '@/types'
import type { Measurements, Person, WeightPoint, Day } from '@/types'
import { addDays, diffDays, mean, normalized, round } from './time'

export const measureLabels = {
  shoulderWidth: '肩宽',
  shoulders: '肩围',
  chest: '胸围',
  waist: '腰围',
  arm: '臂围',
  thigh: '大腿围',
  calf: '小腿围',
}
export const measureTips = {
  shoulderWidth: '请同伴测左右肩峰之间直线距离，反映骨架，勿用软尺绕肩。',
  shoulders: '双臂自然下垂，绕左右三角肌最宽处一圈。',
  chest: '在胸肌最丰满处水平绕胸，正常呼气后读数。',
  waist: '最后一根可触肋骨与髂嵴中点水平绕一圈，不吸腹。',
  arm: '屈肘收紧上臂，水平绕肱二头肌峰，前后使用同一侧。',
  thigh: '站直均分体重，臀褶下最宽处，固定测量高度。',
  calf: '双脚着地，在小腿最宽处测量，同一时段同一侧。',
}
export const heightCuts = [
  162.6, 165.1, 167.6, 170.2, 172.7, 175.3, 177.8, 180.3, 182.9, 185.4, 188, 190.5, 193, 195.6, 198.1, 200.7,
]
export const limits = {
  pro: [
    80.3, 82.6, 84.8, 87.1, 89.4, 92.5, 96.2, 99.3, 103, 106.1, 109.8, 112.9, 116.1, 119.3, 122.5, 125.6,
    128.8,
  ],
  npc: [
    75.7, 78, 80.3, 82.6, 84.8, 88, 91.6, 94.8, 98.4, 101.6, 105.2, 108.4, 111.6, 114.8, 117.9, 121.1, 124.3,
  ],
}
export function weightCap(height: number, league: Person['league'] = 'pro') {
  if (!Number.isFinite(height) || height <= 0) return undefined
  const i = heightCuts.findIndex((c) => height <= c)
  return limits[league][i < 0 ? heightCuts.length : i]
}
export function ratioTargets(height: number, overrides: Measurements = {}): Required<Measurements> {
  const cm = (value: number) => round(normalized(value))
  const waist = overrides.waist ?? cm(height * 0.45)
  return {
    shoulderWidth: cm(height * 0.235),
    shoulders: cm(waist * 1.618),
    chest: cm(waist * 1.42),
    waist,
    arm: cm(waist * 0.52),
    thigh: cm(waist * 0.78),
    calf: cm(waist * 0.5),
    ...Object.fromEntries(Object.entries(overrides).filter(([, v]) => v !== undefined)),
  }
}
export function outlyingTargets(targets: Required<Measurements>) {
  return measurements.filter((key) => !MeasurementSchema.shape[key].safeParse(targets[key]).success)
}
export function weightSeries(days: Day[], date: string, length = 112): WeightPoint[] {
  const map = new Map(days.map((d) => [d.date, d.weight]))
  return Array.from({ length }, (_, i) => {
    const d = addDays(date, 1 - length + i)
    const weights = Array.from({ length: 7 }, (_, j) => map.get(addDays(d, -j))).filter(
      (x): x is number => x !== undefined,
    )
    return { date: d, weight: map.get(d), avg: mean(weights), count: weights.length }
  })
}
export function kgSlope(days: Day[]) {
  const a = days.filter((d) => d.weight !== undefined)
  if (a.length < 3) return undefined
  const x = a.map((d) => diffDays(d.date, a[0].date))
  const mx = mean(x)!,
    my = mean(a.map((d) => d.weight))!
  const variance = x.reduce((s, v) => s + (v - mx) ** 2, 0)
  return variance ? a.reduce((s, d, i) => s + (x[i] - mx) * (d.weight! - my), 0) / variance : undefined
}

import { demoStart } from '@/data/registry'
import { intakeFor, mealInProgress } from '@/lib/diet'
import { energyBalance } from '@/lib/energy'
import { addDays, emptyDay, windowDays } from '@/lib/time'
import { joints } from '@/types'
import type { Day, Library, Mode, Profile, Recovery } from '@/types'

export const sections = {
  state: '恢复状态',
  pain: '关节不适',
  activity: '有氧与活动',
}
export type Section = keyof typeof sections
export const ratings = [
  { key: 'quality', title: '睡眠质量', min: '很差', max: '很好' },
  { key: 'fatigue', title: '疲劳', min: '轻松', max: '很累' },
  { key: 'stress', title: '压力', min: '很小', max: '很大' },
  { key: 'soreness', title: '肌肉酸痛', min: '没有', max: '明显' },
] as const
const keys = [
  'sleep',
  'quality',
  'fatigue',
  'stress',
  'soreness',
  'steps',
  'cardio',
  'minutes',
  'trainingMinutes',
] as const
export const fields: Record<(typeof keys)[number], string> = {
  sleep: '昨晚睡眠',
  quality: '睡眠质量',
  fatigue: '疲劳',
  stress: '压力',
  soreness: '肌肉酸痛',
  steps: '当日步数',
  cardio: '有氧类型',
  minutes: '有氧时长',
  trainingMinutes: '力量时长',
}
export function changesSince(current: Recovery, next: Recovery) {
  const changed: string[] = []
  const cleared: string[] = []
  const compare = (name: string, a?: number | string, b?: number | string) => {
    if (a === b) return
    changed.push(name)
    if (b === undefined) cleared.push(name)
  }
  for (const key of keys) compare(fields[key], current[key], next[key])
  for (const j of joints) compare(j + '部评分', current.pain?.[j], next.pain?.[j])
  return { changed, cleared }
}

// Keep untouched values live when quick logging or a peak-week update changes the record.
// Remove cleared keys, especially pain keys, before the coach counts recorded sites.
export function mergeRecovery(base: Recovery, edits: Recovery): Recovery {
  const next = { ...base, ...edits }
  const pain = { ...base.pain, ...edits.pain }
  for (const j of joints) if (pain[j] === undefined) delete pain[j]
  if (Object.keys(pain).length) next.pain = pain
  else delete next.pain
  for (const key of keys) if (next[key] === undefined) delete next[key]
  return next
}

export function heat(score: number | undefined) {
  if (score === undefined) return 'missing'
  return score >= 7 ? 'stop' : score >= 4 ? 'reduce' : score > 0 ? 'watch' : 'clear'
}

export function startDate(mode: Mode) {
  return mode === 'demo' ? demoStart : '1900-01-01'
}

// Preserve missing calendar days. Nothing after the selected date enters any plot.
export function historyDays(profile: Profile, end: string, count: number, mode: Mode) {
  const rows = new Map(windowDays(profile, end, count).map((d) => [d.date, d]))
  return Array.from({ length: count }, (_, i) => addDays(end, i + 1 - count))
    .filter((date) => date >= startDate(mode) || date === end)
    .map((date) => rows.get(date) ?? emptyDay(date))
}

export function energyPoint(profile: Profile, day: Day, lib: Library) {
  const balance = energyBalance(profile, day, lib)
  const partial = mealInProgress(day)
  const { trainingMinutes, minutes, steps } = day.recovery ?? {}
  return {
    date: day.date,
    partial,
    intake: balance?.intake ?? intakeFor(day, lib)?.kcal,
    out: balance?.out,
    deficit: balance?.deficit,
    // The energy model uses no adjustment for an unrecorded duration.
    // A zero burn is displayed only when the duration was actually logged.
    strength: trainingMinutes === undefined ? undefined : balance?.training,
    cardio: minutes === undefined ? undefined : balance?.cardio,
    steps,
  }
}
export type EnergyPoint = ReturnType<typeof energyPoint>
export const shortDate = (date: string) => date.slice(5).replace('-', '/')
export const integer = (v?: number) => (v === undefined ? '—' : Math.round(v).toLocaleString('zh-CN'))

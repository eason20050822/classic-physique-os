import type { Day, Drill, Intake, PeakLog, Profile, StageTask } from '@/types'
import { round } from '@/lib/time'
import { peakCalendar } from '@/lib/stage'
import { editDay, notify } from '@/state'

export const metrics = [
  { key: 'carbs', name: '碳水', unit: 'g', max: 2000, digits: 1 },
  { key: 'water', name: '饮水', unit: 'L', max: 20, digits: 2 },
  { key: 'sodium', name: '钠', unit: 'mg', max: 50000, digits: 0 },
  { key: 'potassium', name: '钾', unit: 'mg', max: 50000, digits: 0 },
  { key: 'load', name: '训练负荷', unit: '%', max: 100, digits: 0 },
  { key: 'cardio', name: '有氧', unit: '分钟', max: 720, digits: 0 },
] as const

export type Metric = (typeof metrics)[number]
export type Amounts = Pick<PeakLog, Metric['key']>
export type CalendarDay = ReturnType<typeof calendarForView>[number]

export const shortDate = (iso: string) => iso.slice(5).replace('-', '/')
export const countdown = (offset: number) => (offset === 0 ? 'D0' : 'D−' + Math.abs(offset))

export function numberText(n: number | undefined, digits: number) {
  if (n === undefined) return '—'
  const value = round(n, digits)
  return n > 0 && value === 0 ? '<' + 1 / 10 ** digits : String(value)
}

export function measured(day: Day): Amounts {
  const p = day.peak
  return {
    carbs: p?.carbs,
    water: day.water ?? p?.water,
    sodium: p?.sodium,
    potassium: p?.potassium,
    load: p?.load,
    cardio: day.recovery?.minutes ?? p?.cardio,
  }
}

// Never expose a future diary to the view, even when replaying the complete demo season.
export function calendarForView(...args: Parameters<typeof peakCalendar>) {
  return peakCalendar(...args).map(({ day, ...entry }) => ({
    ...entry,
    actual: entry.difference > 0 ? undefined : measured(day),
  }))
}

export function fromDiet(intake: Intake): Amounts {
  return {
    carbs: round(intake.carbs),
    sodium: Math.round(intake.sodium),
    potassium: Math.round(intake.potassium),
  }
}

export function writeLog(day: Day, amounts: Amounts, notes: string) {
  // Shared fields can exist before the first peak entry. Include them in both
  // places so clearing them also synchronizes on that first edit.
  day.peak = { ...day.peak, ...amounts, notes: notes.trim() || undefined }
  if (day.water !== amounts.water) day.water = amounts.water
  if (day.recovery?.minutes !== amounts.cardio) {
    day.recovery = { ...day.recovery, minutes: amounts.cardio }
  }
}

export function withCheck(
  current: string[] | undefined,
  id: string,
  checked: boolean,
  exclusive?: Set<string>,
) {
  const rest = (current ?? []).filter((item) => item !== id && !(checked && exclusive?.has(item)))
  return checked ? [...rest, id] : rest
}

export function toggleCheck(day: Day, id: string, exclusive?: Set<string>) {
  const checked = !day.completed?.includes(id)
  if (
    editDay((draft) => {
      draft.completed = withCheck(draft.completed, id, checked, exclusive)
    }, day.date)
  ) {
    notify((checked ? '已打卡 · ' : '已取消打卡 · ') + day.date, checked ? 'green' : 'muted')
  }
}

export function practiceHistory(profile: Profile, drills: Drill[], date: string) {
  const ids = new Set(drills.map((drill) => drill.id))
  const days = new Set(
    profile.days
      .filter((day) => day.date <= date && day.completed?.some((id) => ids.has(id)))
      .map((day) => day.date),
  )
  const previous = days.size - Number(days.has(date))
  // The first four stages each describe three practice days, the fifth is open-ended.
  const suggested = drills[Math.min(Math.floor(previous / 3), drills.length - 1)]
  return { ids, days, previous, suggested }
}

const stageGroups = [
  { name: '赛前准备', times: ['报名时', '赛前两周', '赛前排练', '音乐截止前', '出发前'] },
  { name: '报到与油彩', times: ['赛前报到', '舞台上色'] },
  { name: '候场与充血', times: ['后台候场', '后台热身'] },
  { name: '上台与赛后', times: ['上台前', '两轮之间', '赛后'] },
]

export function checklist(tasks: StageTask[], completed: string[] = []) {
  return stageGroups.map(({ name, times }) => {
    const items = tasks.filter((item) => times.includes(item.when))
    const count = items.filter((item) => completed.includes(item.id)).length
    return { name, items, count }
  })
}

export function stageHistory(profile: Profile, tasks: StageTask[], date: string) {
  const { start, show } = profile.person
  const through = date < show ? date : show
  const ids = new Set(tasks.map((task) => task.id))
  const confirmed = new Set<string>()
  const prior = new Map<string, string>()
  for (const day of profile.days) {
    if (day.date < start || day.date > through) continue
    for (const id of day.completed ?? []) {
      if (!ids.has(id)) continue
      confirmed.add(id)
      if (day.date < date && day.date > (prior.get(id) ?? '')) prior.set(id, day.date)
    }
  }
  return { count: confirmed.size, prior, start, through }
}

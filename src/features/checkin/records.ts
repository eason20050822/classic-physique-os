import type { CheckIn, Day } from '@/types'
import { views } from '@/types'

export type Angle = (typeof views)[number]
export type RecordDay = Day & { checkIn: CheckIn }
export type Comparison = { earlier?: RecordDay; later: RecordDay }
export type Selection = { earlier?: string; later?: string }
export type OpenEditor = (date: string, angle: Angle) => void
export type OpenPreview = (record: RecordDay, angle: Angle) => void

export const grades = [
  { key: 'fullness', label: '饱满度', hint: '肌肉看起来有多充实' },
  { key: 'dryness', label: '干度', hint: '皮下轮廓看起来有多清晰' },
  { key: 'separation', label: '分离度', hint: '肌肉之间的分界有多明显' },
  { key: 'pump', label: '泵感', hint: '肌肉充血、绷紧的感觉有多强' },
] as const

export const shortDate = (date: string, other?: string) =>
  date.slice(other && date.slice(0, 4) !== other.slice(0, 4) ? 2 : 5).replaceAll('-', '/')
export const photoCount = (entry: Pick<CheckIn, 'photos'>) =>
  views.filter((view) => entry.photos[view]).length

export function historyToDate(days: Day[], date: string) {
  return days
    .filter((day): day is RecordDay => day.date <= date && !!day.checkIn)
    .sort((a, b) => b.date.localeCompare(a.date))
}

// A saved date can disappear after a local deletion or a sync. Rebuild the pair from
// visible records so the left side always predates the right and the two never coincide.
export function comparison(records: RecordDay[], selected: Selection): Comparison | undefined {
  const latest = records[0]
  if (!latest) return
  const later = records.find((item) => item.date === selected.later) ?? latest
  const earlier =
    records.find((item) => item.date === selected.earlier && item.date < later.date) ??
    records.find((item) => item.date < later.date)
  if (!earlier && later !== latest) return { earlier: later, later: latest }
  return { earlier, later }
}

export function firstAngle(pair?: Comparison): Angle {
  const { earlier, later } = pair ?? {}
  return (
    views.find((angle) => earlier?.checkIn.photos[angle] && later?.checkIn.photos[angle]) ??
    views.find((angle) => later?.checkIn.photos[angle]) ??
    views.find((angle) => earlier?.checkIn.photos[angle]) ??
    '正面'
  )
}

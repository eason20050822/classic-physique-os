import { markers } from '@/data/health'
import { HealthSchema, labKeys, RangeSchema } from '@/types'
import type { Day, Health, LabKey, LabRanges } from '@/types'

export const groups = Array.from(new Set(labKeys.map((key) => markers[key].group))).map((name) => ({
  name,
  keys: labKeys.filter((key) => markers[key].group === name),
}))

export function rangeLabel(bounds: LabRanges[LabKey]) {
  const { low, high } = bounds ?? {}
  if (low !== undefined && high !== undefined) return low + ' – ' + high
  if (low !== undefined) return '≥ ' + low
  if (high !== undefined) return '≤ ' + high
  return ''
}

export function hasRecord(day: Day) {
  return (
    !!day.health?.notes ||
    labKeys.some((key) => day.health?.[key] !== undefined || !!rangeLabel(day.labRanges?.[key]))
  )
}

export function recordDays(days: Day[], through: string) {
  return days.filter((d) => d.date <= through && hasRecord(d)).sort((a, b) => a.date.localeCompare(b.date))
}

export function primaryMetric(day?: Day) {
  return (
    labKeys.find((key) => day?.health?.[key] !== undefined) ??
    labKeys.find((key) => rangeLabel(day?.labRanges?.[key])) ??
    'sbp'
  )
}

export type EditTarget = { date: string; key: LabKey }
export type FieldKey = 'value' | 'low' | 'high'
type Row = Partial<Record<FieldKey, string>>
export type Draft = Partial<Record<LabKey, Row>> & { notes?: string }

export function rowFor(day: Day, key: LabKey, edits: Draft) {
  return {
    value: String(day.health?.[key] ?? ''),
    low: String(day.labRanges?.[key]?.low ?? ''),
    high: String(day.labRanges?.[key]?.high ?? ''),
    ...edits[key],
  }
}

export function clearedDay() {
  const edits: Draft = { notes: '' }
  for (const key of labKeys) edits[key] = { value: '', low: '', high: '' }
  return edits
}

function parse(text: string) {
  const normalized = text.normalize('NFKC').trim()
  if (!normalized) return undefined
  // Keep incomplete decimals and report qualifiers out of the saved values.
  if (!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized)) return NaN
  const n = Number(normalized)
  return n === 0 && /[1-9]/.test(normalized.split(/e/i)[0]) ? NaN : n
}

export function readDraft(day: Day, edits: Draft) {
  const health: Health = {}
  const ranges: LabRanges = {}
  const errors: Partial<Record<LabKey, { field: FieldKey; message: string }>> = {}
  const notes = (edits.notes ?? day.health?.notes ?? '').trim()
  const removed: string[] = []
  const changed: LabKey[] = []
  if (notes) health.notes = notes
  if (!notes && day.health?.notes) removed.push('备注')
  for (const key of labKeys) {
    const { unit, name } = markers[key]
    const row = rowFor(day, key, edits)
    const value = parse(row.value)
    const low = parse(row.low)
    const high = parse(row.high)
    const prior = day.labRanges?.[key]
    if (value !== day.health?.[key] || low !== prior?.low || high !== prior?.high) changed.push(key)
    if (value === undefined && day.health?.[key] !== undefined) removed.push(name)
    else if (
      (low === undefined && prior?.low !== undefined) ||
      (high === undefined && prior?.high !== undefined)
    )
      removed.push(name + '的参考限值')
    if (value !== undefined) {
      const field = HealthSchema.shape[key].unwrap()
      if (field.safeParse(value).success) health[key] = value
      else {
        errors[key] = {
          field: 'value',
          message: '可录入 ' + field.minValue + '～' + field.maxValue + ' ' + unit + '，请核对数字和单位。',
        }
      }
    }
    if (low === undefined && high === undefined) continue
    const bounds = { ...(low !== undefined ? { low } : {}), ...(high !== undefined ? { high } : {}) }
    if (RangeSchema.safeParse(bounds).success) ranges[key] = bounds
    else if (!errors[key]) {
      const invalidLow = !RangeSchema.shape.low.safeParse(low).success
      const invalidHigh = !RangeSchema.shape.high.safeParse(high).success
      errors[key] = {
        field: invalidLow ? 'low' : 'high',
        message:
          invalidLow || invalidHigh
            ? '参考限值请填 0～100000 的数字，未提供的一侧留空。'
            : '参考下限不能超过上限。',
      }
    }
  }
  const dirty = changed.length > 0 || notes !== (day.health?.notes ?? '').trim()
  return { health, ranges, dirty, removed, changed, errors }
}

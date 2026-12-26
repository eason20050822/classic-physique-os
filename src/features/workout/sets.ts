import { loadGuide } from '@/data/load-guides'
import { round } from '@/lib/time'
import type { TrainingSet } from '@/types'
import { effortValue } from './model'
import type { Effort, Slot } from './model'

export type Draft = {
  kg: string
  reps: string
  effort: string
  rest: string
  warmup: boolean
  note: string
}
export type NumberKey = 'kg' | 'reps' | 'effort' | 'rest'

export function copySet(set: TrainingSet, mode: Effort): Draft {
  return {
    kg: String(set.kg),
    reps: String(set.reps),
    rest: String(set.rest),
    effort: String(effortValue(mode, set.rir)),
    note: set.note ?? '',
    warmup: set.warmup,
  }
}

export function initialDraft(slot: Slot, previous: TrainingSet | undefined, mode: Effort): Draft {
  const recent = slot.sets.at(-1)
  if (recent) return { ...copySet(recent, mode), note: '' }
  const { exercise, item } = slot
  const noLoad = exercise.kind === '自重' || exercise.kind === '弹力带'
  return {
    kg: previous ? String(previous.kg) : noLoad ? '0' : '',
    reps: String(item?.minReps ?? previous?.reps ?? ''),
    effort: String(effortValue(mode, item?.rir ?? previous?.rir ?? 2)),
    rest: String(item?.rest ?? previous?.rest ?? 90),
    warmup: false,
    note: '',
  }
}

export type Control = {
  field: NumberKey
  label: string
  unit: string
  min: number
  max: number
  step: number
  integer?: boolean
}
export function controlsFor(slot: Slot, mode: Effort): Control[] {
  const guide = loadGuide(slot.exercise)
  const quantity = guide.unit === '次' ? '次数' : guide.unit === '秒' ? '保持时长' : '行走距离'
  return [
    { field: 'kg', label: guide.loadLabel, unit: 'kg', min: 0, max: 1500, step: 2.5 },
    {
      field: 'reps',
      label: quantity,
      unit: guide.unit,
      min: 1,
      max: 500,
      step: guide.unit === '次' ? 1 : 5,
      integer: true,
    },
    {
      field: 'effort',
      label: mode === 'RIR' ? '保留余力' : '用力程度',
      unit: mode,
      min: 0,
      max: 10,
      step: 0.5,
    },
    { field: 'rest', label: '组间休息', unit: '秒', min: 0, max: 3600, step: 15, integer: true },
  ]
}

export function validValue(s: string, control: Control) {
  const n = Number(s)
  return (
    s.trim() !== '' &&
    Number.isFinite(n) &&
    n >= control.min &&
    n <= control.max &&
    (!control.integer || Number.isInteger(n))
  )
}
export function readSet(input: Draft, mode: Effort, id: string, exerciseId: string): TrainingSet {
  const note = input.note.trim()
  return {
    id,
    exerciseId,
    kg: Number(input.kg),
    reps: Number(input.reps),
    rest: Number(input.rest),
    rir: effortValue(mode, Number(input.effort)),
    warmup: input.warmup,
    ...(note ? { note } : {}),
  }
}
export function adjust(s: string, control: Control, sign: 1 | -1) {
  const current = Number(s)
  const n = Number.isFinite(current) ? current : control.min
  const result = round(n + sign * control.step, 6)
  return String(Math.max(control.min, Math.min(control.max, control.integer ? Math.round(result) : result)))
}

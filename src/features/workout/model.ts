import type { Brain, Exercise, Library, PlanItem, TrainingSet } from '@/types'
import { loadGuide } from '@/data/load-guides'
import { e1RM, isWork } from '@/lib/training'
import { eligibleSwap } from '@/lib/substitution'
import { round } from '@/lib/time'

export type Slot = {
  exercise: Exercise
  item?: PlanItem
  original?: Exercise
  sets: TrainingSet[]
  formal: number
  complete: boolean
  sore: boolean
}

export function workoutFor(brain: Brain, lib: Library, sets: TrainingSet[], selected: string) {
  const groups = new Map<string, TrainingSet[]>()
  for (const set of sets) {
    const group = groups.get(set.exerciseId)
    if (group) group.push(set)
    else groups.set(set.exerciseId, [set])
  }
  const original = brain.plan.days[brain.sessionIndex].items
  function slot(id: string, item?: PlanItem, source?: string): Slot {
    const exercise = lib.exercise[id]
    const logged = groups.get(id) ?? []
    const formal = logged.filter((s) => !s.warmup).length
    return {
      exercise,
      item,
      original: source && source !== id ? lib.exercise[source] : undefined,
      formal,
      complete: !!item && formal >= item.sets,
      sets: logged,
      sore: brain.soreJoints.some((j) => exercise.caution.includes(j)),
    }
  }
  const planned = brain.session.items.map((item, i) => slot(item.exerciseId, item, original[i]?.exerciseId))
  const inPlan = new Set(planned.map((s) => s.exercise.id))
  // Keep any logs left behind by a day change or substitution separately editable.
  const other = new Set(groups.keys())
  if (selected && Object.hasOwn(lib.exercise, selected)) other.add(selected)
  const extra = [...other].filter((id) => !inPlan.has(id)).map((id) => slot(id))
  const list = [...planned, ...extra]
  const goal = planned.reduce((sum, s) => sum + (s.item?.sets ?? 0), 0)
  const done = planned.reduce((sum, s) => sum + Math.min(s.formal, s.item?.sets ?? 0), 0)
  const warmups = sets.filter((s) => s.warmup).length
  const unplanned = sets.length - warmups - done
  const current =
    list.find((s) => s.exercise.id === selected) ??
    planned.find((s) => !s.complete && !s.sore) ??
    planned.find((s) => !s.complete) ??
    list[0]
  const at = current ? list.indexOf(current) : -1
  const next = [...planned.slice(at + 1), ...planned.slice(0, at)].find(
    (s) => s !== current && !s.complete && !s.sore,
  )
  return { planned, extra, list, goal, done, warmups, unplanned, current, at, next }
}
export type Workout = ReturnType<typeof workoutFor>

export function alternatives(slot: Slot, brain: Brain, lib: Library) {
  if (!slot.item || brain.pause || brain.dayType === '休息') return []
  const from = slot.exercise
  const coach = brain.swaps.find((s) => s.from.id === from.id)
  const used = new Set(brain.session.items.map((i) => i.exerciseId))
  const ids = new Set([slot.original?.id, coach?.to.id, ...from.alternatives])
  const options: Exercise[] = []
  for (const id of ids) {
    if (!id || used.has(id)) continue
    const ex = lib.exercise[id]
    if (!ex || (brain.soreJoints.length && !eligibleSwap(from, ex, brain.soreJoints))) continue
    options.push(ex)
  }
  return options
}

export function target(slot: Slot) {
  const { item, exercise } = slot
  if (!item) return '计划外记录'
  const reps = item.minReps === item.maxReps ? item.minReps : item.minReps + '–' + item.maxReps
  return item.sets + ' 组 × ' + reps + ' ' + loadGuide(exercise).unit
}
export function maxEstimate(ex: Exercise, sets: TrainingSet[]) {
  if (!loadGuide(ex).estimate) return
  let best: number | undefined
  for (const s of sets) {
    if (!isWork(s)) continue
    const estimate = e1RM(s.kg, s.reps, s.rir)
    if (estimate !== undefined && (best === undefined || best < estimate)) best = estimate
  }
  return best
}
export type Effort = 'RIR' | 'RPE'
export function effortValue(mode: Effort, value: number) {
  return mode === 'RIR' ? value : round(10 - value, 6)
}

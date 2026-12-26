import { loadGuide } from '@/data/load-guides'
import { alternateNames } from '@/data/search-words'
import { isProgramUsed } from '@/lib/schedule'
import { normalizeQuery } from '@/lib/search'
import { substituteItem } from '@/lib/substitution'
import { round, uid } from '@/lib/time'
import { muscles, PlanItemSchema, ProgramSchema } from '@/types'
import type { Exercise, Library, PlanItem, Profile, Program, Session } from '@/types'

export const maxDays = 14
export const maxItems = 25
export const maxPrograms = 100
export const defaultDescription = '按列表顺序每天轮换，最后一天结束后回到第一天。'

export function newSession(type: Session['type']): Session {
  return { name: type === '休息' ? '休息日' : type + '训练', type, items: [] }
}

export function createPlan(): Program {
  return { id: uid(), name: '', description: '', days: [newSession('全身')] }
}

export function duplicatePlan(source: Program, all: Program[]): Program {
  const names = new Set(all.map((plan) => plan.name))
  let name = source.name
  for (let i = 1; names.has(name); i++) {
    const suffix = ' · 副本' + (i > 1 ? ' ' + i : '')
    name =
      source.name
        .slice(0, 90 - suffix.length)
        .replace(/[\uD800-\uDBFF]$/, '')
        .trimEnd() + suffix
  }
  return { ...structuredClone(source), id: uid(), name }
}

export function reorder<T>(list: T[], index: number, to: number) {
  if (to < 0 || to >= list.length || index < 0 || index >= list.length) return list
  const result = [...list]
  result.splice(to, 0, ...result.splice(index, 1))
  return result
}

export function setsFor(session: Session) {
  return session.items.reduce((sum, item) => sum + item.sets, 0)
}

// Standard plan volume, independent of substitutions, tapering and work already logged.
export function splitFor(plan: Program) {
  const total = plan.days.reduce((sum, day) => sum + setsFor(day), 0)
  const length = plan.days.length
  const training = plan.days.filter((d) => d.type !== '休息').length
  return { total, training, rest: length - training, weekly: round((total * 7) / length) }
}

export function muscleVolume(plan: Program, lib: Library) {
  const items = plan.days.flatMap((s) => s.items)
  return muscles
    .map((muscle) => {
      const total = items
        .filter((i) => lib.exercise[i.exerciseId].muscle === muscle)
        .reduce((sum, item) => sum + item.sets, 0)
      return { muscle, total, weekly: round((total * 7) / plan.days.length) }
    })
    .sort((a, b) => b.total - a.total)
}

export function targetFor(item: PlanItem, ex: Exercise) {
  const range = item.minReps === item.maxReps ? item.minReps : item.minReps + '–' + item.maxReps
  return item.sets + ' 组 × ' + range + ' ' + loadGuide(ex).unit
}

export function findExercises(lib: Library, search: string, muscle: string) {
  const words = search.trim().split(/\s+/).map(normalizeQuery).filter(Boolean)
  return lib.exercises.filter((ex) => {
    if (muscle && ex.muscle !== muscle) return false
    if (!words.length) return true
    const machine = lib.machine[ex.equipment]
    const terms = [
      ex.name,
      ex.en,
      ex.id,
      ex.kind,
      ex.muscle,
      ex.region,
      ...ex.secondary,
      machine?.name,
      machine?.en,
      alternateNames[ex.id],
      alternateNames[ex.equipment],
    ]
      .filter(Boolean)
      .map(normalizeQuery)
    return words.every((word) => terms.some((term) => term.includes(word)))
  })
}

export function initialItem(ex: Exercise, lib: Library, from?: PlanItem): PlanItem {
  const unit = loadGuide(ex).unit
  if (from) {
    return loadGuide(lib.exercise[from.exerciseId]).unit === unit
      ? { ...from, exerciseId: ex.id }
      : substituteItem(from, ex.id, lib)
  }
  const [minReps, maxReps] = unit === '次' ? [8, 12] : unit === '米' ? [10, 20] : [5, 10]
  return { exerciseId: ex.id, sets: 2, minReps, maxReps, rir: 3, rest: 120 }
}

export type Targets = Record<Exclude<keyof PlanItem, 'exerciseId'>, string>

export function readItem(ex: Exercise, values: Targets) {
  const number = (value: string) => (value.trim() ? Number(value) : undefined)
  const result = PlanItemSchema.safeParse({
    exerciseId: ex.id,
    sets: number(values.sets),
    minReps: number(values.minReps),
    maxReps: number(values.maxReps),
    rir: number(values.rir),
    rest: number(values.rest),
  })
  if (result.success) return { item: result.data }
  const field = result.error.issues[0].path[0]
  const unit = loadGuide(ex).unit
  if (field === 'sets') return { field, error: '组数请填 1 到 12 之间的整数。' }
  if (field === 'rir') return { field, error: '预留余力（RIR）请填 0 到 10 之间的数值。' }
  if (field === 'rest') return { field, error: '组间休息请填 10 到 900 之间的整数秒。' }
  if (field === 'minReps' || field === 'maxReps') {
    return { field, error: '每组目标请填 1 到 100 之间的整数，单位是“' + unit + '”。' }
  }
  return { field: 'maxReps', error: '目标上限不能小于下限。固定目标时请填写相同的数值。' }
}

type Validation = { data: Program } | { error: string; day?: number }
export function readPlan(plan: Program, lib: Library): Validation {
  if (!plan.name.trim()) return { error: '请填写计划名称。' }
  for (const [index, session] of plan.days.entries()) {
    const prefix = '第 ' + (index + 1) + ' 天'
    const fail = (text: string) => ({ error: prefix + text, day: index })
    if (!session.name.trim()) return fail('需要一个名称。')
    if (session.type !== '休息' && !session.items.length) return fail('还没有动作，请添加动作或改为休息日。')
    if (session.type === '休息' && session.items.length) return fail('仍有动作，请先移除或改为训练日。')
    const ids = new Set<string>()
    for (const { exerciseId } of session.items) {
      const ex = lib.exercise[exerciseId]
      if (!ex) return fail('包含动作库中找不到的动作，请替换。')
      if (ids.has(exerciseId)) return fail('重复安排了“' + ex.name + '”，请移除或替换其中一项。')
      ids.add(exerciseId)
    }
  }
  const parsed = ProgramSchema.safeParse({
    ...plan,
    description: plan.description.trim() || defaultDescription,
  })
  return parsed.success ? { data: parsed.data } : { error: '请检查名称、说明长度和各日动作目标。' }
}

// Check the live profile again at commit time, including changes from another tab or sync.
export function editableIndex(profile: Profile, source: Program) {
  const index = profile.programs.findIndex((p) => p.id === source.id)
  if (index < 0 || isProgramUsed(profile, source.id)) return -1
  return JSON.stringify(profile.programs[index]) === JSON.stringify(source) ? index : -1
}

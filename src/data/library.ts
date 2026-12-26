import * as exercises0 from './exercises/press'
import * as exercises1 from './exercises/fly'
import * as exercises2 from './exercises/lat'
import * as exercises3 from './exercises/row'
import * as exercises4 from './exercises/dpress'
import * as exercises5 from './exercises/draise'
import * as exercises6 from './exercises/curl'
import * as exercises7 from './exercises/triceps'
import * as exercises8 from './exercises/grip'
import * as exercises9 from './exercises/quad'
import * as exercises10 from './exercises/ham'
import * as exercises11 from './exercises/glute'
import * as exercises12 from './exercises/hip'
import * as exercises13 from './exercises/calf'
import * as exercises14 from './exercises/core'
import * as exercises15 from './exercises/spine'
import * as equipment0 from './equipment/chest'
import * as equipment1 from './equipment/back'
import * as equipment2 from './equipment/squat'
import * as equipment3 from './equipment/legs'
import * as equipment4 from './equipment/weights'
import * as equipment5 from './equipment/cable'
import * as equipment6 from './equipment/gear'
import * as nutrition0 from './nutrition/protein'
import * as nutrition1 from './nutrition/starch'
import * as nutrition2 from './nutrition/produce'
import * as nutrition3 from './nutrition/extras'
import * as nutrition4 from './nutrition/peri'
import * as nutrition5 from './nutrition/supplements'
import * as programs0 from './programs/classic'
import * as programs1 from './programs/basics'
import * as posing0 from './posing/front'
import * as posing1 from './posing/back'
import * as posing2 from './posing/practice'
import * as peak0 from './peak-week/plan'
import type { Library } from '@/types'
const exercises = [
  ...exercises0.default,
  ...exercises1.default,
  ...exercises2.default,
  ...exercises3.default,
  ...exercises4.default,
  ...exercises5.default,
  ...exercises6.default,
  ...exercises7.default,
  ...exercises8.default,
  ...exercises9.default,
  ...exercises10.default,
  ...exercises11.default,
  ...exercises12.default,
  ...exercises13.default,
  ...exercises14.default,
  ...exercises15.default,
]
const equipment = [
  ...equipment0.default,
  ...equipment1.default,
  ...equipment2.default,
  ...equipment3.default,
  ...equipment4.default,
  ...equipment5.default,
  ...equipment6.default,
]
const foods = [...nutrition0.default, ...nutrition1.default, ...nutrition2.default, ...nutrition3.default]
const indexById = <T extends { id: string }>(items: T[]): Record<string, T> =>
  Object.assign(Object.create(null), Object.fromEntries(items.map((v) => [v.id, v])))
export const fdcIds: Record<string, number> = {
  ...nutrition0.fdcIds,
  ...nutrition1.fdcIds,
  ...nutrition2.fdcIds,
  ...nutrition3.fdcIds,
}
export const lib: Library = {
  exercises,
  equipment,
  foods,
  programs: [...programs0.default, ...programs1.default],
  peri: nutrition4.default,
  supplements: nutrition5.default,
  poses: [...posing0.default, ...posing1.default],
  drills: posing2.drills,
  stageTasks: posing2.stageTasks,
  peakPlan: peak0.default,
  exercise: indexById(exercises),
  machine: indexById(equipment),
  food: indexById(foods),
}
export const references: Record<string, string[]> = {
  'exercises/press': exercises0.references,
  'exercises/fly': exercises1.references,
  'exercises/lat': exercises2.references,
  'exercises/row': exercises3.references,
  'exercises/dpress': exercises4.references,
  'exercises/draise': exercises5.references,
  'exercises/curl': exercises6.references,
  'exercises/triceps': exercises7.references,
  'exercises/grip': exercises8.references,
  'exercises/quad': exercises9.references,
  'exercises/ham': exercises10.references,
  'exercises/glute': exercises11.references,
  'exercises/hip': exercises12.references,
  'exercises/calf': exercises13.references,
  'exercises/core': exercises14.references,
  'exercises/spine': exercises15.references,
  'equipment/chest': equipment0.references,
  'equipment/back': equipment1.references,
  'equipment/squat': equipment2.references,
  'equipment/legs': equipment3.references,
  'equipment/weights': equipment4.references,
  'equipment/cable': equipment5.references,
  'equipment/gear': equipment6.references,
  'nutrition/protein': nutrition0.references,
  'nutrition/starch': nutrition1.references,
  'nutrition/produce': nutrition2.references,
  'nutrition/extras': nutrition3.references,
  'nutrition/peri': nutrition4.references,
  'nutrition/supplements': nutrition5.references,
  'programs/classic': programs0.references,
  'programs/basics': programs1.references,
  'posing/front': posing0.references,
  'posing/back': posing1.references,
  'posing/practice': posing2.references,
  'peak-week/plan': peak0.references,
}
const eqGroups = [equipment0, equipment1, equipment2, equipment3, equipment4, equipment5, equipment6]
export function sourcesFor(id: string): string[] {
  const ex = lib.exercise[id]
  if (ex) return references['exercises/' + id.split('-')[0]] ?? []
  const eq = lib.machine[id]
  if (eq)
    return [
      ...new Set([
        ...(eq.source ? [eq.source] : []),
        ...(eqGroups.find((m) => m.default.some((v) => v.id === id))?.references ?? []),
      ]),
    ]
  return []
}

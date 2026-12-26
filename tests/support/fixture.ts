import lat from '@/data/exercises/lat'
import grip from '@/data/exercises/grip'
import quad from '@/data/exercises/quad'
import triceps from '@/data/exercises/triceps'
import press from '@/data/exercises/press'
import { demoDate } from '@/data/registry'
import type { Library, Profile, PlanItem } from '@/types'

const exercises = [...lat, ...grip, ...quad, ...triceps, ...press]
export const item: PlanItem = { exerciseId: 'lat-01', sets: 4, minReps: 8, maxReps: 12, rir: 1, rest: 120 }
export const lib: Library = {
  exercises,
  exercise: Object.fromEntries(exercises.map((x) => [x.id, x])),
  equipment: [],
  machine: {},
  foods: [],
  food: {},
  peri: [],
  supplements: [],
  poses: [],
  drills: [],
  stageTasks: [],
  peakPlan: [],
  programs: [
    {
      id: 'classic',
      name: '背部训练',
      description: '两组下拉',
      days: [{ name: '下拉', type: '拉', items: [item] }],
    },
  ],
}
export const profile: Profile = {
  version: 1,
  person: {
    name: '记录员',
    height: 179,
    age: 29,
    weight: 82,
    fatEstimated: false,
    sex: '男',
    years: 2,
    frequency: 3,
    activity: 1.45,
    goal: '备赛',
    phase: '备赛',
    show: '2026-11-22',
    start: '2026-08-03',
    programId: 'classic',
    league: 'pro',
  },
  programs: [],
  favorites: [],
  days: [
    {
      date: demoDate,
      sets: [{ id: 'set-001', exerciseId: 'lat-01', kg: 50, reps: 8, rir: 2, warmup: false, rest: 90 }],
      meals: [],
      recovery: { pain: { 肩: 2 } },
    },
  ],
}

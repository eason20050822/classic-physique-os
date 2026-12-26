import { afterEach, expect, it, vi } from 'vitest'
import lat from '@/data/exercises/lat'
import grip from '@/data/exercises/grip'
import quad from '@/data/exercises/quad'
import triceps from '@/data/exercises/triceps'
import press from '@/data/exercises/press'
import { demoDate } from '@/data/registry'
import { eligibleSwap, substituteItem, swapInfo } from '@/lib/substitution'
import { safeSwaps } from '@/lib/training'
import { applyCoachSwaps, swapToday } from '@/state/session'
import { getState, initialize, patchDay, flushStorage } from '@/state'
import type { Library, Profile, PlanItem } from '@/types'

const exercises = [...lat, ...grip, ...quad, ...triceps, ...press]
const item: PlanItem = { exerciseId: 'lat-01', sets: 4, minReps: 8, maxReps: 12, rir: 1, rest: 120 }
const lib: Library = {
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
const profile: Profile = {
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
afterEach(() => {
  vi.unstubAllGlobals()
})
it('excludes movement changes and incompatible units from symptom-based choices', () => {
  const x = lib.exercise
  expect(swapInfo(x['triceps-11'], x['press-10']).sameTarget).toBe(false)
  expect(eligibleSwap(x['triceps-11'], x['press-10'], ['肘'])).toBe(false)
  expect(eligibleSwap(x['grip-07'], x['grip-06'], ['腕'])).toBe(false)
  expect(eligibleSwap(x['grip-09'], x['grip-13'], ['腕'])).toBe(false)
  expect(safeSwaps(['quad-01'], ['膝'], lib)).toEqual([])
  expect(safeSwaps(['lat-01', 'lat-02'], ['肩'], lib).every((s) => s.to.id !== 'lat-02')).toBe(true)
})
it('changes the dose when going from timed holds to loaded carries', () => {
  const v = substituteItem({ ...item, exerciseId: 'grip-07', minReps: 40, maxReps: 60 }, 'grip-06', lib)
  expect([v.minReps, v.maxReps, v.sets, v.rir]).toEqual([10, 20, 2, 3])
  expect(substituteItem(item, 'lat-02', lib).rir).toBe(2)
})
it('keeps original sets through a second swap, reversal and a severe-pain veto', async () => {
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('location', { pathname: '/', hash: '' })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
  await initialize(lib, profile)
  expect(applyCoachSwaps()).toBe(true)
  expect(getState().day.substitutions).toEqual({ 'lat-01': 'lat-02' })
  expect(swapToday([{ from: 'lat-02', to: 'lat-03' }])).toBe(true)
  expect(getState().day.substitutions).toEqual({ 'lat-01': 'lat-03' })
  expect(getState().brain.session.items[0].exerciseId).toBe('lat-03')
  expect(swapToday([{ from: 'lat-03', to: 'lat-01' }])).toBe(false)
  patchDay({ recovery: { pain: { 肩: 0 } } })
  expect(swapToday([{ from: 'lat-03', to: 'lat-01' }])).toBe(true)
  expect(getState().day.substitutions).toEqual({})
  patchDay({ recovery: { pain: { 肩: 8 } } })
  expect(getState().brain.pause).toBe(true)
  expect(applyCoachSwaps()).toBe(false)
  expect(getState().day.sets).toEqual(profile.days[0].sets)
  await flushStorage()
})

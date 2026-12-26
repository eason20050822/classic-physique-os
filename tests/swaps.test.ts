import { afterEach, expect, it, vi } from 'vitest'
import { item, lib, profile } from './support/fixture'
import { eligibleSwap, substituteItem, swapInfo } from '@/lib/substitution'
import { safeSwaps } from '@/lib/training'
import { applyCoachSwaps, swapToday } from '@/state/session'
import { getState, initialize, patchDay, flushStorage } from '@/state'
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
  patchDay({ peak: { water: 1.4, cardio: 20 } })
  expect(getState().day.water).toBe(1.4)
  expect(getState().day.recovery?.minutes).toBe(20)
  patchDay({ water: 1.6, recovery: { minutes: 25 } })
  expect(getState().day.peak?.water).toBe(1.6)
  expect(getState().day.peak?.cardio).toBe(25)
  await flushStorage()
})

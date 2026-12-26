import { expect, it } from 'vitest'
import { lib } from '@/data/library'
import { joints } from '@/types'
import { sessionFor, safeSwaps } from '@/lib/training'
import { assess } from '@/lib/brain'
import { profile } from './support/fixture'
import { addDays, emptyDay } from '@/lib/time'
import { demoDate } from '@/data/registry'
import { loadGuide } from '@/data/load-guides'

it('checks every combination of the six pain locations against all catalog substitutions', () => {
  let seen = 0,
    violations = 0
  for (let mask = 1; mask < 2 ** joints.length; mask++) {
    const sore = joints.filter((_, i) => ((1 << i) & mask) !== 0)
    for (const ex of lib.exercises) {
      const swaps = safeSwaps([ex.id], sore, lib)
      for (const swap of swaps) {
        if (
          swap.to.muscle !== ex.muscle ||
          loadGuide(swap.to).unit !== loadGuide(ex).unit ||
          swap.to.caution.some((j) => sore.includes(j))
        )
          violations++
        seen++
      }
    }
  }
  expect(seen).toBeGreaterThan(100)
  expect(violations).toBe(0)
})
it('retains rest days and observes stage volume ceilings for all nine rotations', () => {
  for (const plan of lib.programs) {
    const p = structuredClone(profile)
    p.person.programId = plan.id
    for (const entry of lib.peakPlan) {
      const d = addDays(p.person.show, entry.offset)
      const { session, sessionIndex, dayType } = sessionFor(p, d, lib)
      const normal = plan.days[sessionIndex].items.reduce((n, item) => n + item.sets, 0)
      expect(session.items.reduce((n, item) => n + item.sets, 0)).toBe(
        Math.floor((normal * entry.load) / 100),
      )
      if (!normal || entry.offset >= -2) expect(dayType).toBe('休息')
      expect(session.items.every((item) => item.rir >= 3)).toBe(true)
    }
  }
})
it('suppresses the low-volume prompt until planned work is considered, without crediting unlogged sets', () => {
  const p = structuredClone(profile)
  p.days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(demoDate, i - 6)
    const session = sessionFor(p, date, lib).session
    return {
      ...emptyDay(date),
      sets:
        i === 6
          ? []
          : session.items.flatMap((v) =>
              Array.from({ length: v.sets }, (_, n) => ({
                id: v.exerciseId + '-set-' + n,
                exerciseId: v.exerciseId,
                kg: 20,
                reps: v.minReps,
                rir: v.rir,
                rest: v.rest,
                warmup: false,
              })),
            ),
    }
  })
  const b = assess(p, demoDate, lib)
  const lat = b.volume.find((v) => v.muscle === '背阔')!
  expect(lat.sets).toBeLessThan(lat.mev)
  expect(b.alerts.some((a) => a.key === 'low' && a.title.includes('背阔'))).toBe(false)
  expect(b.session.items.filter((i) => lib.exercise[i.exerciseId].muscle === '背阔').length).toBeGreaterThan(
    0,
  )
})

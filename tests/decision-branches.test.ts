import { expect, it } from 'vitest'
import { profile, lib, item } from './support/fixture'
import { demoDate } from '@/data/registry'
import { assess, targetAt } from '@/lib/brain'
import { programFor, prescription } from '@/lib/training'
import { addDays, emptyDay } from '@/lib/time'
import type { Profile } from '@/types'
function steady(steps: number, weightChange = 0) {
  const p = structuredClone(profile)
  p.days = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(demoDate, i - 13)
    const { protein, carbs, fat, fiber, sodium, potassium } = targetAt(profile, date, lib)
    return {
      ...emptyDay(date),
      weight: 82 + weightChange * i,
      measurements: { waist: 81 },
      macros: { protein, carbs, fat, fiber, sodium, potassium },
      recovery: {
        steps,
        sleep: 8,
        quality: 4,
        stress: 2,
        soreness: 2,
        fatigue: 1,
        pain: { 肩: 0, 肘: 0, 腕: 0, 下背: 0, 膝: 0, 踝: 0 },
      },
    }
  })
  return p
}
const plateau = (p: Profile) => assess(p, demoDate, lib).alerts.find((x) => x.key === 'plateau')
it('distinguishes rising activity, low steps and steady high steps before changing intake', () => {
  const p = steady(8200)
  expect(plateau(p)?.simple).toMatch(/800 步/)
  for (const day of p.days.slice(-7)) day.recovery!.steps = 6200
  expect(plateau(p)?.simple).toContain('上周的水平')
  for (const day of p.days.slice(-7)) day.recovery!.steps = 12000
  expect(plateau(p)?.simple).toContain('已经多走')
  expect(plateau(p)?.to).toBe('recovery')
  expect(plateau(steady(0))?.simple).toContain('计步设备')
  expect(plateau(steady(11000))?.simple).toContain('休息日')
  expect(plateau(steady(11000))?.to).toBe('nutrition')
  const noWaist = steady(11000)
  for (const day of noWaist.days) delete day.measurements
  expect(plateau(noWaist)?.simple).toContain('量两次腰围')
  expect(plateau(noWaist)?.to).toBe('physique')
  p.days.at(-1)!.measurements!.waist = 80
  expect(plateau(p)).toBeUndefined()
})
it('blocks diet cuts and extra steps when coverage or recovery is inadequate', () => {
  const p = steady(10500)
  for (const day of p.days.slice(-3)) delete day.macros
  expect(plateau(p)?.simple).toContain('补齐')
  p.days.at(-1)!.recovery!.pain!.膝 = 3
  expect(plateau(p)).toBeUndefined()
  p.days.at(-1)!.recovery!.pain!.膝 = 0
  p.days.at(-1)!.bodyFat = 7
  expect(plateau(p)).toBeUndefined()
  const missing = steady(10300)
  delete missing.days.at(-3)!.weight
  expect(plateau(missing)).toBeUndefined()
})
it('separates a fast drop from a plateau and prevents normal training on severe symptoms', () => {
  const p = steady(9200, -0.2)
  const b = assess(p, demoDate, lib)
  expect(b.alerts.some((a) => a.key === 'fast')).toBe(true)
  expect(b.plateau).toBe(false)
  expect(b.rate).toBeLessThan(-1)
  p.days.at(-1)!.health = { sbp: 180 }
  const severe = assess(p, demoDate, lib)
  expect(severe.readiness).toBe(0)
  expect(severe.readinessText).toBe('暂停训练')
  expect(severe.swaps).toHaveLength(0)
  expect(severe.alerts[0].key).toBe('bp')
})
it('flags early weight loss only when five or more comparable readings span enough days', () => {
  const p = steady(8100, -0.2)
  p.days = p.days.slice(-7)
  const b = assess(p, demoDate, lib)
  expect(b.rate).toBeUndefined()
  expect(b.slope).toBeCloseTo(-0.2, 5)
  expect(b.alerts.some((v) => v.key === 'fast')).toBe(true)
  p.days = p.days.slice(-4)
  expect(assess(p, demoDate, lib).alerts.some((v) => v.key === 'fast')).toBe(false)
})
it('protects a novice from picking an advanced six-day split based on availability alone', () => {
  expect(programFor({ frequency: 6, years: 0, goal: '增肌' })).toBe('full-body')
  expect(programFor({ frequency: 7, years: 0.8, goal: '备赛' })).toBe('upper-lower')
  expect(programFor({ frequency: 6, years: 5, goal: '备赛' })).toBe('classic-six')
  expect(programFor({ frequency: 6, years: 4, goal: '塑形' })).toBe('arnold')
})
it('keeps the diet review available after a non-contest cut crosses the suggested horizon', () => {
  const p = steady(8200)
  p.person.goal = '刷脂'
  p.person.show = addDays(demoDate, -1)
  expect(plateau(p)?.simple).toContain('800 步')
  delete p.days.at(-1)!.recovery
  expect(plateau(p)?.simple).toContain('暂时别再减餐')
})
it('alerts on unresolved health readings and clears the hold after a new comparable reading', () => {
  const p = steady(8500)
  p.days.at(-2)!.sets = [{ ...profile.days[0].sets[0] }]
  p.days.at(-3)!.health = { glucose: 7 }
  p.days.at(-1)!.health = { sbp: 120 }
  const brain = assess(p, demoDate, lib)
  expect(brain.alerts.some((a) => a.key === 'lab-review')).toBe(true)
  expect(plateau(p)).toBeUndefined()
  expect(prescription(item, p, demoDate, lib, brain).title).toBe('本次不加量')
  p.days.at(-1)!.health!.glucose = 5
  expect(assess(p, demoDate, lib).alerts.some((a) => a.key === 'lab-review')).toBe(false)
})
it('cross-checks a drop in matching lifts with a steep weight trend before suggesting progress', () => {
  const p = steady(8200, -0.2)
  p.days.at(-2)!.sets = [{ ...profile.days[0].sets[0] }]
  p.days.at(-9)!.sets = [{ ...profile.days[0].sets[0], kg: 60 }]
  const brain = assess(p, demoDate, lib)
  expect(brain.alerts.find((x) => x.key === 'fast')?.title).toContain('更吃力')
  expect(prescription(item, p, demoDate, lib, brain).simple).not.toContain('多做')
})

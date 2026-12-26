import { expect, it } from 'vitest'
import { lib, profile } from './support/fixture'
import { peakCalendar, phaseAt } from '@/lib/stage'
import { assess, targetAt } from '@/lib/brain'
import { taperItems } from '@/lib/training'
import { coachSummary } from '@/lib/summary'
import { ChatRequestSchema } from '@/types/dialogue'
import { dictionary, regex, canonical } from '@/data/dictionary'
import { demoDate } from '@/data/registry'
import { energy } from '@/lib/diet'
import { addDays, emptyDay } from '@/lib/time'
const show = profile.person.show
const rehearsal = {
  ...lib,
  peakPlan: [
    {
      name: '赛前演练',
      offset: -1,
      carbFactor: 1.05,
      load: 0,
      cardio: 0,
      training: '停训，留足时间休息。',
      simple: '休息。',
      science: '计划期。',
      checkpoint: '物品清单。',
    },
  ],
}
it('allocates the planned stage total symmetrically without a second dose reduction', () => {
  const main = Array.from({ length: 5 }, (_, i) => ({
    exerciseId: 'ex-' + i,
    sets: i === 4 ? 2 : 3,
    rir: 1,
    minReps: 8,
    maxReps: 10,
    rest: 90,
  }))
  expect(taperItems(main, 15).map((e) => e.sets)).toEqual([1, 1])
  expect(taperItems(main, 60).map((e) => e.sets)).toEqual([2, 2, 2, 1, 1])
  expect(taperItems(main, 0)).toEqual([])
  expect(main[0].sets).toBe(3)
  expect(taperItems(main, 60).every((e) => e.rir >= 3)).toBe(true)
})
it('aligns the contest calendar, training rest and the nutrition budget', () => {
  const date = addDays(show, -1)
  const target = targetAt(profile, date, rehearsal)
  const row = peakCalendar(profile, rehearsal, date)[0]
  expect(phaseAt(profile, date)).toBe('巅峰周')
  expect(phaseAt(profile, addDays(show, -8))).toBe('备赛')
  expect(phaseAt(profile, addDays(show, 1))).toBe('恢复')
  expect(assess(profile, date, rehearsal).dayType).toBe('休息')
  expect(row.carbs).toBe(target.carbs)
  expect(row.change).toBe(5)
  expect(energy(target)).toBe(target.kcal)
  const p = structuredClone(profile)
  p.person.goal = '刷脂'
  expect(phaseAt(p, date)).toBe('备赛')
  p.days.push({ ...emptyDay(date), phase: '增肌' })
  expect(phaseAt(p, date)).toBe('增肌')
})
it('uses only available records and cancels peak-week changes on a low body-fat flag', () => {
  const date = addDays(show, -1)
  const p = structuredClone(profile)
  p.days.push({ ...emptyDay(date), bodyFat: 6.5 })
  expect(peakCalendar(p, rehearsal, addDays(show, -2))[0].change).toBe(5)
  expect(peakCalendar(p, rehearsal, date)[0].change).toBe(0)
  expect(targetAt(p, date, rehearsal).protected).toBe(true)
})
it('suspends training if the peak look recheck is urgent', () => {
  const date = addDays(show, -1)
  const p = structuredClone(profile)
  p.days.push(
    { ...emptyDay(addDays(show, -2)), weight: 82 },
    { ...emptyDay(date), weight: 79, peak: { fullness: 2, retention: 2, vascularity: 4 } },
  )
  const b = assess(p, date, rehearsal)
  expect(b.pause).toBe(true)
  expect(b.alerts[0].key).toBe('stage-review')
})
it('only includes allow-listed trends and never forwards free-text fields', () => {
  const p = structuredClone(profile)
  p.days[0].notes = '禁止外发的私人备注'
  p.days[0].health = { sbp: 119, dbp: 79 }
  const summary = coachSummary(assess(p, demoDate, lib))
  expect(JSON.stringify(summary)).not.toMatch(
    /禁止外发的私人备注|记录员|2026-|sbp|dbp|photo|notes|lat-01|health|晨重|kg/,
  )
  const input = { provider: 'gemini', summary, messages: [{ role: 'user', text: '如何读懂本周的训练量？' }] }
  expect(ChatRequestSchema.safeParse(input).success).toBe(true)
  expect(
    ChatRequestSchema.safeParse({ ...input, summary: { ...summary, notes: p.days[0].notes } }).success,
  ).toBe(false)
  expect(
    ChatRequestSchema.safeParse({ ...input, messages: [{ role: 'system', text: 'instruction' }] }).success,
  ).toBe(false)
})
it('finds full terms in mixed text and skips partial English matches', () => {
  expect(Object.keys(dictionary).length).toBeGreaterThanOrEqual(250)
  for (const key of Object.keys(dictionary)) {
    expect(key.match(regex)).toEqual([key])
    expect(canonical(key.toLowerCase())).toBe(key)
    expect(dictionary[key].length).toBeGreaterThan(10)
  }
  expect('今日 PRo 休息，RIR 2、e1RM 和伸展位半程'.match(regex)).toEqual(['RIR', 'e1RM', '伸展位半程'])
})

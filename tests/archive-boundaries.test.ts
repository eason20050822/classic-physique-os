import { expect, it } from 'vitest'
import { item, lib, profile } from './support/fixture'
import { PhotoSchema, SessionSchema } from '@/types'
import { backupJSON, parseBackup, validProfile } from '@/state/persistence'
import { demoDate } from '@/data/registry'
import { addDays } from '@/lib/time'
import { scheduleProgram } from '@/lib/schedule'
import { sessionFor } from '@/lib/training'

it('rejects a fake photo and a MIME mismatch while allowing all sixteen offline tiles', () => {
  for (let i = 1; i <= 4; i++)
    for (let j = 1; j <= 4; j++) expect(PhotoSchema.safeParse('demo-' + i + '-' + j).success).toBe(true)
  const jpeg = btoa('\xff\xd8\xff' + 'a'.repeat(24))
  expect(PhotoSchema.safeParse('data:image/jpeg;base64,' + jpeg).success).toBe(true)
  expect(PhotoSchema.safeParse('data:image/png;base64,' + jpeg).success).toBe(false)
  expect(PhotoSchema.safeParse('data:image/webp;base64,' + btoa('invalid'.repeat(6))).success).toBe(false)
  expect(PhotoSchema.safeParse('data:image/jpeg;base64,xyz').success).toBe(false)
})
it('uses the historical block for session validation instead of the latest plan', () => {
  const p = structuredClone(profile)
  p.programs.push({
    id: 'alternating',
    name: '一练一休',
    description: '训练后留出一天休息',
    days: [
      { name: '拉', type: '拉', items: [item, { ...item, exerciseId: 'lat-02' }] },
      { name: '休', type: '休息', items: [] },
    ],
  })
  scheduleProgram(p, lib, addDays(demoDate, -1), 'alternating')
  scheduleProgram(p, lib, addDays(demoDate, 3), 'classic')
  p.days[0].sessionIndex = 1
  const clean = parseBackup(backupJSON(p, 'private'), lib)
  expect(sessionFor(clean, demoDate, lib).dayType).toBe('休息')
  p.days[0].sessionIndex = 0
  p.days[0].substitutions = { 'lat-01': 'lat-02' }
  expect(() => validProfile(p, lib)).toThrow('替换动作与当天计划冲突')
  p.days[0].substitutions = { 'lat-03': 'lat-04' }
  expect(() => validProfile(p, lib)).toThrow('替换动作与当天计划冲突')
  p.days[0].substitutions = { 'lat-01': 'lat-03' }
  expect(validProfile(p, lib).days[0].substitutions).toEqual(p.days[0].substitutions)
})
it('refuses conflicting totals or duplicate workout slots before modifying any profile', () => {
  const p = structuredClone(profile)
  p.days[0].macros = { carbs: 200, protein: 120, fat: 70, fiber: 28, sodium: 2000, potassium: 3400 }
  p.days[0].meals.push({ id: 'meal-a', foodId: 'rice', meal: 1, grams: 75, cooked: false })
  expect(() => validProfile(p, lib)).toThrow('全天汇总')
  expect(SessionSchema.safeParse({ name: '训练', type: '拉', items: [item, item] }).success).toBe(false)
  expect(SessionSchema.safeParse({ name: '休息', type: '休息', items: [item] }).success).toBe(false)
  expect(SessionSchema.safeParse({ name: '拉', type: '拉', items: [] }).success).toBe(false)
})

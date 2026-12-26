import { expect, it } from 'vitest'
import { item, lib, profile } from './support/fixture'
import { demoDate } from '@/data/registry'
import { scheduleProgram, isProgramUsed } from '@/lib/schedule'
import { sessionFor } from '@/lib/training'
import { addDays, emptyDay } from '@/lib/time'
import { validProfile } from '@/state/persistence'
import { mealInProgress } from '@/lib/diet'
import { energyBalance } from '@/lib/energy'
import { assess } from '@/lib/brain'
import { weeklyReport } from '@/lib/report'
import type { Food } from '@/types'

it('preserves historical plans and starts the selected slot independently of the prep calendar', () => {
  const p = structuredClone(profile)
  const oldStart = p.person.start
  p.programs.push({
    id: 'new-week',
    name: '交替训练',
    description: '一练一休',
    days: [
      { name: '拉', type: '拉', items: [item] },
      { name: '休息', type: '休息', items: [] },
    ],
  })
  scheduleProgram(p, lib, demoDate, 'new-week', 1)
  const saved = validProfile(p, lib)
  expect(saved.person.start).toBe(oldStart)
  expect(sessionFor(saved, addDays(demoDate, -1), lib).plan.id).toBe('classic')
  expect(sessionFor(saved, demoDate, lib).dayType).toBe('休息')
  expect(sessionFor(saved, addDays(demoDate, 1), lib).dayType).toBe('拉')
  expect(sessionFor(saved, addDays(demoDate, 2), lib).dayType).toBe('休息')
  expect(saved.days[0].sets).toEqual(profile.days[0].sets)
  expect(isProgramUsed(saved, 'classic')).toBe(true)
  expect(() => scheduleProgram(p, lib, demoDate, 'new-week', 9)).toThrow()
  scheduleProgram(p, lib, addDays(demoDate, 5), 'classic')
  expect(sessionFor(p, addDays(demoDate, 4), lib).plan.id).toBe('new-week')
  expect(sessionFor(p, addDays(demoDate, 6), lib).plan.id).toBe('classic')
})
it('ignores unfinished food plans for the weekly deficit while including them in live intake', () => {
  const p = structuredClone(profile),
    today = p.days[0]
  const rice: Food = {
    id: 'rice',
    name: '白米',
    category: '谷物',
    basis: '干重',
    protein: 7,
    carbs: 80,
    fat: 1,
    fiber: 1,
    sodium: 5,
    potassium: 100,
    portion: 70,
    yieldFactor: 2.4,
    note: '生米净重，烹煮前称量。',
  }
  const library = { ...lib, foods: [rice], food: { rice } }
  const meal = { id: 'meal-a', foodId: 'rice', meal: 1, grams: 50, cooked: false }
  today.meals = [meal]
  today.menu = [meal, { ...meal, id: 'meal-b', meal: 2 }]
  const yesterday = {
    ...emptyDay(addDays(demoDate, -1)),
    macros: { protein: 140, fat: 80, carbs: 240, sodium: 2200, potassium: 3100, fiber: 30 },
  }
  p.days.unshift(yesterday)
  const b = assess(p, demoDate, library)
  expect(mealInProgress(today, demoDate)).toBe(true)
  expect(b.intake?.carbs).toBe(40)
  expect(b.loggedMeals).toBe(1)
  expect(weeklyReport(p, demoDate, b, library).kcal).toBe(2240)
  expect(assess(p, addDays(demoDate, 1), library).loggedMeals).toBe(1)
  expect(energyBalance(p, today, library)).toBeUndefined()
  today.meals.push(today.menu[1])
  expect(mealInProgress(today, demoDate)).toBe(false)
  expect(assess(p, demoDate, library).loggedMeals).toBe(2)
  expect(energyBalance(p, today, library)?.intake).toBe(357)
  delete today.menu
  expect(mealInProgress(today, demoDate)).toBe(true)
  today.foodComplete = true
  expect(mealInProgress(today, demoDate)).toBe(false)
  expect(assess(p, addDays(demoDate, 1), library).loggedMeals).toBe(2)
  today.foodComplete = false
  expect(energyBalance(p, today, library)).toBeUndefined()
  expect(assess(p, demoDate, library).loggedMeals).toBe(1)
})

import type { Day, DayType, Food, Intake, Library, Macros, Meal, Person, Phase, Target } from '@/types'
import { clamp, round, normalized } from './time'
export const nutrients = ['protein', 'carbs', 'fat', 'fiber', 'sodium', 'potassium'] as const
export function energy(m: Pick<Macros, 'protein' | 'carbs' | 'fat'>) {
  return round(m.protein * 4 + m.carbs * 4 + m.fat * 9, 2)
}
export function macrosTotal(values: Macros[]): Intake {
  const result: Macros = { protein: 0, carbs: 0, fat: 0, fiber: 0, sodium: 0, potassium: 0 }
  for (const v of values) for (const k of nutrients) result[k] += v[k]
  return { ...result, kcal: energy(result) }
}
export function rawGrams(item: Meal, f: Food) {
  return item.cooked ? item.grams / (item.yieldFactor ?? f.yieldFactor) : item.grams
}
export function mealMacros(item: Meal, f: Food): Intake {
  const ratio = rawGrams(item, f) / 100
  const values = Object.fromEntries(nutrients.map((k) => [k, f[k] * ratio])) as Macros
  return { ...values, kcal: energy(values) }
}
export function mealInProgress(day: Day, asOf = day.date) {
  if (day.date > asOf) return true
  if (!day.meals.length) return false
  if (day.foodComplete !== undefined) return !day.foodComplete
  const logged = new Set(day.meals.map((m) => m.meal))
  // Midnight must not turn a partial diary into a very low-calorie day.
  if (day.menu?.length && day.menu.some((m) => !logged.has(m.meal))) return true
  // Legacy custom menus can deliberately use fewer than five named slots.
  if (!day.mealCount && day.menu?.length) return logged.size < 2
  const count = day.mealCount ?? (logged.has(6) ? 6 : 5)
  for (let slot = 1; slot <= count; slot++) if (!logged.has(slot)) return true
  return false
}
export function intakeFor(day: Day, lib: Library): Intake | undefined {
  if (day.meals.length)
    return macrosTotal(
      day.meals.filter((m) => lib.food[m.foodId]).map((m) => mealMacros(m, lib.food[m.foodId])),
    )
  return day.macros ? { ...day.macros, kcal: energy(day.macros) } : undefined
}
// Recover the rounding remainder with whole grams, keeping the energy floor.
export function carbFloor(kcal: number, protein: number, fat: number) {
  return Math.max(0, Math.ceil((kcal - 4 * protein - 9 * fat) / 4))
}
export function targetsFor(
  person: Person,
  weight: number,
  type: DayType,
  phase: Phase = person.phase,
): Target {
  const male = person.sex === '男'
  const rmr = Math.max(
    900,
    Math.round(10 * weight + 6.25 * person.height - 5 * person.age + (male ? 5 : -161)),
  )
  const tdee = Math.max(rmr, person.maintenance ?? Math.round(rmr * person.activity))
  const bmi = normalized(weight / (person.height / 100) ** 2)
  const protect =
    bmi < 18.5 ||
    person.age < 20 ||
    bmi > 40 ||
    (person.bodyFat !== undefined && person.bodyFat < (male ? 8 : 17))
  const cycle =
    protect || phase === '巅峰周' || phase === '恢复'
      ? '平衡'
      : type === '腿' || type === '全身'
        ? '高碳'
        : type === '休息'
          ? '低碳'
          : '中碳'
  const offset =
    phase === '备赛' ? (protect ? 0 : -0.12) : phase === '增肌' && person.goal !== '塑形' ? 0.06 : 0
  const shift = cycle === '高碳' ? 0.055 : cycle === '低碳' ? -0.045 : 0
  const budget = Math.max(rmr, Math.round(tdee * (1 + offset + shift)))
  const protein = Math.round(Math.min(weight * (phase === '备赛' ? 2 : 1.8), (budget * 0.32) / 4))
  const fat = Math.round(clamp(weight * 0.82, (budget * 0.23) / 9, (budget * 0.32) / 9))
  const carbs = Math.max(
    carbFloor(protect ? tdee : rmr, protein, fat),
    Math.round((budget - 4 * protein - 9 * fat) / 4),
  )
  const kcal = energy({ protein, carbs, fat })
  return {
    rmr,
    tdee,
    cycle,
    phase,
    protected: protect,
    protein,
    carbs,
    fat,
    kcal,
    fiber: Math.round(kcal * 0.014),
    water: male ? 3 : 2.2,
    sodium: 2300,
    potassium: male ? 3400 : 2600,
  }
}

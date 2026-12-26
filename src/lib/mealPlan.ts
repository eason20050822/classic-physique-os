import { menus } from '@/data/menu'
import type { MenuTheme } from '@/data/menu'
import type { Food, Intake, Library, Meal, Target } from '@/types'
import { macrosTotal, mealMacros, rawGrams } from './diet'
import { clamp, round, uid } from './time'

export const macroKeys = ['protein', 'carbs', 'fat'] as const
export type MacroKey = (typeof macroKeys)[number]

export function groupedMenu(theme: MenuTheme, count: 5 | 6) {
  const result = structuredClone(theme.meals)
  if (count === 5) {
    const [from, to] = theme.combine
    result[to].title += '与' + result[from].title
    result[to].items.push(...result[from].items)
    result[to].note += result[from].note
    result.splice(from, 1)
  }
  return result
}
export function mealTotal(entries: Meal[], lib: Library): Intake {
  return macrosTotal(entries.map((m) => mealMacros(m, lib.food[m.foodId])))
}
export function menuDeviation(actual: Intake, target: Target) {
  return Math.max(
    ...(['kcal', ...macroKeys] as const).map((k) => Math.abs(actual[k] - target[k]) / Math.max(1, target[k])),
  )
}
export function convertedWeight(m: Meal, food: Food, cooked: boolean, ratio = food.yieldFactor) {
  return round(rawGrams(m, food) * (cooked ? ratio : 1))
}
export function equivalent(m: Meal, from: Food, to: Food, key: MacroKey, cooked = false) {
  if (to[key] <= 0 || from[key] <= 0 || !Number.isFinite(m.grams)) return
  const grams = ((rawGrams(m, from) * from[key]) / to[key]) * (cooked ? to.yieldFactor : 1)
  if (!Number.isFinite(grams) || grams < 0.1 || grams > 5000) return
  return { id: m.id, meal: m.meal, foodId: to.id, cooked, grams: round(grams) }
}
const coreSwaps: Record<MacroKey, string[]> = {
  protein: ['chicken', 'lean-beef', 'cod', 'egg-white', 'salmon', 'tofu', 'yogurt'],
  carbs: ['rice', 'oats', 'potato', 'sweet-potato', 'rice-cream', 'brown-rice', 'steamed-rice'],
  fat: ['olive-oil', 'almond', 'peanut-butter'],
}
export function swaps(m: Meal, lib: Library, key: MacroKey) {
  const source = lib.food[m.foodId]
  const prior = mealMacros(m, source)
  return lib.foods
    .flatMap((food) => {
      if (food.id === source.id || food[key] < Math.min(source[key] * 0.16, 4)) return []
      const next = equivalent(m, source, food, key, false)
      if (!next || next.grams > food.portion * 4 || next.grams < food.portion * 0.12) return []
      const macros = mealMacros(next, food)
      const fraction = ((key === 'fat' ? 9 : 4) * macros[key]) / Math.max(1, macros.kcal)
      if (fraction < 0.24) return []
      const score =
        Math.abs(prior.kcal - macros.kcal) / (prior.kcal + 1) +
        (food.category === source.category ? 0 : 0.15) +
        Math.abs(Math.log(next.grams / food.portion)) * 0.1 -
        (coreSwaps[key].includes(food.id) ? 0.5 : 0) -
        (key === 'carbs' &&
        ['谷物', '薯类'].includes(source.category) &&
        ['谷物', '薯类'].includes(food.category)
          ? 0.35
          : 0)
      return [{ next, food, macros, score }]
    })
    .sort((a, b) => a.score - b.score)
}

/** Minimize relative macro errors plus a small penalty for large serving changes.
 * Only confirmed items count toward logged intake. */
export function buildMenu(themeId: string, count: 5 | 6, target: Target, lib: Library): Meal[] {
  const theme = menus.find((m) => m.id === themeId)
  if (!theme) throw new Error('找不到餐单主题')
  const recipes = groupedMenu(theme, count)
  const rows = recipes.flatMap((r, index) =>
    r.items.map(([id, g]) => ({ id, food: lib.food[id], g, meal: index + 1 })),
  )
  const base = macrosTotal(
    rows.map(({ id, food, g }) =>
      mealMacros({ id: 'm-auto', foodId: id, grams: g, meal: 1, cooked: false }, food),
    ),
  )
  const scale = clamp(target.kcal / base.kcal, 0.42, 2.2)
  const init = rows.map(({ food, g }) => {
    const primary = macroKeys.reduce((key, m) =>
      food[key] * (key === 'fat' ? 9 : 4) >= food[m] * (m === 'fat' ? 9 : 4) ? key : m,
    )
    return (
      g *
      (food.category === '果蔬'
        ? clamp(scale, 0.85, 1.15)
        : clamp(target[primary] / Math.max(1, base[primary]), 0.33, 2.45))
    )
  })
  const matrix = rows.map(({ food }, i) =>
    macroKeys.map((k) => (food[k] * init[i]) / 100 / Math.max(1, target[k])),
  )
  const multiplier = rows.map(() => 1)
  const residual = macroKeys.map((_, k) => matrix.reduce((s, r) => s + r[k], -1))
  const ridge = 0.000065
  for (let step = 0; step < 140; step++) {
    let maxShift = 0
    for (let order = 0; order < rows.length; order++) {
      const i = step % 2 === 0 ? order : rows.length - 1 - order
      const coeff = matrix[i],
        { food, g } = rows[i]
      const gradient = coeff.reduce((sum, c, k) => sum + c * residual[k], ridge * (multiplier[i] - 1))
      const hessian = coeff.reduce((sum, c) => sum + c * c, ridge)
      const min = food.category === '果蔬' ? (g * 0.6) / init[i] : 0.28
      const max = Math.max(min, Math.min(2.3, (g * 2.5) / init[i]))
      const proposed = clamp(multiplier[i] - gradient / hessian, min, max)
      const diff = proposed - multiplier[i]
      multiplier[i] = proposed
      for (let k = 0; k < 3; k++) residual[k] += diff * coeff[k]
      maxShift = Math.max(maxShift, Math.abs(diff))
    }
    if (maxShift < 0.0001) break
  }
  const plan = rows.map((row, i) => ({
    id: uid(),
    foodId: row.id,
    meal: row.meal,
    cooked: false,
    grams: Math.max(1, Math.round(init[i] * multiplier[i])),
  }))
  // Search nearby whole-gram adjustments after rounding. Keep each recipe recognisable.
  const initial = plan.map((m) => m.grams)
  const total = mealTotal(plan, lib)
  const error = macroKeys.map((key) => total[key] - target[key])
  const cost = (e: number[]) => e.reduce((s, v, i) => s + (v / Math.max(1, target[macroKeys[i]])) ** 2, 0)
  for (let pass = 0; pass < 20; pass++) {
    let best = cost(error),
      index = -1,
      change = 0
    if (best < 0.000001) break
    for (const [i, item] of plan.entries())
      for (const diff of [-2, -1, 1, 2]) {
        if (
          item.grams + diff < 1 ||
          Math.abs(item.grams + diff - initial[i]) > Math.min(8, Math.max(1, initial[i] * 0.12))
        )
          continue
        const adjusted = error.map((v, j) => v + (rows[i].food[macroKeys[j]] * diff) / 100)
        const score = cost(adjusted)
        if (score < best - 1e-11) {
          best = score
          index = i
          change = diff
        }
      }
    if (index === -1) break
    plan[index].grams += change
    macroKeys.forEach((key, k) => (error[k] += (rows[index].food[key] * change) / 100))
  }
  return plan
}

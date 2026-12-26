import proteins from '../src/data/nutrition/protein'
import starch from '../src/data/nutrition/starch'
import produce from '../src/data/nutrition/produce'
import extras from '../src/data/nutrition/extras'
import { strict as assert } from 'node:assert'
import { menus } from '../src/data/menu'
import { buildMenu, mealTotal, macroKeys } from '../src/lib/mealPlan'
import { targetsFor } from '../src/lib/diet'
import { lib as defaults, profile } from '../tests/support/fixture'
const foods = [...proteins, ...starch, ...produce, ...extras]
const lib = { ...defaults, foods, food: Object.fromEntries(foods.map((f) => [f.id, f])) }
for (const menu of menus) {
  let count = 0,
    worst = 0,
    mean = 0
  for (const weight of [52, 64, 78, 92, 110])
    for (const sex of ['男', '女'] as const)
      for (const phase of ['备赛', '增肌', '巅峰周', '恢复'] as const)
        for (const day of ['腿', '推', '休息'] as const)
          for (const meals of [5, 6] as const) {
            const age = 30,
              height = sex === '男' ? 181 : 165
            const t = targetsFor(
              { ...profile.person, height, weight, sex, age, phase, activity: 1.55, goal: '备赛' },
              weight,
              day,
            )
            const plan = buildMenu(menu.id, meals, t, lib)
            const n = mealTotal(plan, lib)
            const max = Math.max(...macroKeys.map((k) => Math.abs(n[k] / t[k] - 1)))
            worst = Math.max(max, worst)
            mean += max
            count++
            assert(new Set(plan.map((m) => m.meal)).size === meals)
            assert(plan.every((m) => m.grams > 0 && Number.isFinite(m.grams)))
            assert(max < 0.02, menu.name + ' 宏量拟合偏差超过 2%')
          }
  console.log(
    menu.name,
    count,
    '种组合。最大相对偏差',
    (worst * 100).toFixed(2) + '%',
    '平均最差偏差',
    ((mean / count) * 100).toFixed(2) + '%',
  )
}

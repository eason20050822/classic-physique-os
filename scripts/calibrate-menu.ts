import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { menus, pantry } from '../src/data/menu'
import { buildMenu, mealTotal, macroKeys } from '../src/lib/mealPlan'
import { targetsFor } from '../src/lib/diet'
import type { Person, Library } from '../src/types'
const data = JSON.parse(readFileSync('artifacts/usda.json', 'utf8'))
const lib = {
  food: Object.fromEntries(
    Object.entries(pantry).map(([id, n]) => [
      id,
      { ...data[n], category: ['banana', 'spinach', 'broccoli', 'blueberry'].includes(id) ? '果蔬' : '主食' },
    ]),
  ),
} as Library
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
              { height, weight, sex, age, phase, activity: 1.55, goal: '备赛' } as Person,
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

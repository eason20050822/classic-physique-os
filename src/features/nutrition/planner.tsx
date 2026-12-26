import { useState } from 'react'
import { ChefHat, Download, ShoppingBasket, Trash2 } from 'lucide-react'
import { menus } from '@/data/menu'
import { rawGrams } from '@/lib/diet'
import { buildMenu, convertedWeight, macroKeys, mealTotal, menuDeviation } from '@/lib/mealPlan'
import { fmt, round, signed } from '@/lib/time'
import { editDay, notify, patchDay, useApp } from '@/state'
import { foodGroups } from '@/types'
import { Button, Card, Empty, Modal, Segments, Title } from '@/ui'
import { Basis, Confirm, MealPhoto, mealsPerDay, nutrientText } from './shared'
import type { Decision } from './shared'
import s from './nutrition.module.css'

function ShoppingList({ close }: { close: () => void }) {
  const { day, lib } = useApp()
  const [subset, setSubset] = useState<'full' | 'pending'>('full')
  const meals = new Set(day.meals.map((m) => m.meal))
  const rows = (day.menu ?? []).filter((m) => subset === 'full' || !meals.has(m.meal))
  const entries = foodGroups
    .map((group) => {
      const list = lib.foods
        .filter((f) => f.category === group)
        .flatMap((f) => {
          const selected = rows.filter((m) => m.foodId === f.id)
          if (!selected.length) return []
          const base = selected.reduce((sum, m) => sum + rawGrams(m, f), 0)
          const cooked = selected.reduce(
            (sum, m) => sum + (m.cooked ? m.grams : convertedWeight(m, f, true, m.yieldFactor)),
            0,
          )
          return [{ food: f, base: round(base, 2), cooked: f.basis === '即食' ? undefined : round(cooked) }]
        })
      return { group, list }
    })
    .filter((entry) => entry.list.length)
  function download() {
    const lines = [
      'FORMA · ' + day.date + ' · ' + (subset === 'full' ? '全天计划' : '未记录餐次') + '备餐清单',
      '按可食部分估算原料净重，熟重仅供分餐参考。',
      ...entries.flatMap(({ group, list }) => [
        '',
        group,
        ...list.map(
          ({ food, base, cooked }) =>
            food.name +
            '  ' +
            food.basis +
            ' ' +
            base +
            ' g' +
            (cooked === undefined ? '' : '  熟重约 ' + cooked + ' g'),
        ),
      ]),
    ]
    const href = URL.createObjectURL(
      new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/plain;charset=utf-8' }),
    )
    const a = document.createElement('a')
    a.href = href
    a.download = 'FORMA-' + day.date + '-备餐清单.txt'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(href), 1000)
    notify('已生成备餐清单文件')
  }
  return (
    <Modal open title="备餐清单" onClose={close}>
      <div className="stack">
        {!day.macros && (
          <Segments
            value={subset}
            label="备餐清单范围"
            items={[
              { value: 'full', label: '全天计划' },
              { value: 'pending', label: '未记录餐次' },
            ]}
            onChange={setSubset}
          />
        )}
        <p className="meta">
          {subset === 'pending' ? '只统计没有任何实吃记录的餐次。' : '按计划合并同一种食材。'}
          称可食部分净重，分装时以同一锅的实测出成率为准。
        </p>
        {entries.length === 0 ? (
          <Empty>计划中的每餐都已有实吃记录。</Empty>
        ) : (
          <>
            {entries.map(({ group, list }) => (
              <div key={group} className={s.shoppingGroup}>
                <h3 className="gold">{group}</h3>
                {list.map(({ food, base, cooked }) => (
                  <div key={food.id}>
                    <span>{food.name}</span>
                    <div>
                      <span>
                        {food.basis} {base} g
                      </span>
                      {cooked !== undefined && <small>熟重约 {cooked} g</small>}
                    </div>
                  </div>
                ))}
              </div>
            ))}
            <Button variant="gold" onClick={download}>
              <Download />
              下载清单
            </Button>
          </>
        )}
      </div>
    </Modal>
  )
}

export function MealChart() {
  const { day, lib } = useApp()
  const count = Math.max(
    mealsPerDay(day),
    ...day.meals.map((m) => m.meal),
    ...(day.menu ?? []).map((m) => m.meal),
  )
  const [chosen, setChosen] = useState<number>()
  if (!day.meals.length && !day.menu?.length) return null
  const split = Array.from({ length: count }, (_, i) => {
    const n = i + 1
    const planned = day.menu?.filter((m) => m.meal === n)
    const logged = day.meals.filter((m) => m.meal === n)
    return {
      n,
      plan: planned?.length ? mealTotal(planned, lib).kcal : undefined,
      actual: logged.length ? mealTotal(logged, lib).kcal : undefined,
    }
  })
  const high = Math.max(1, ...split.flatMap((row) => [row.plan ?? 0, row.actual ?? 0]))
  const current =
    split.find((row) => row.n === chosen) ??
    split.findLast((row) => row.actual !== undefined) ??
    split.find((row) => row.plan !== undefined) ??
    split[0]
  const details = (row: typeof current) =>
    '第 ' + row.n + ' 餐 · 计划 ' + fmt(row.plan, 0) + ' / 实吃 ' + fmt(row.actual, 0) + ' kcal'
  return (
    <figure className={s.chart}>
      <div className="between">
        <h3>分餐热量</h3>
        <div className={s.chartKey}>
          <span>计划</span>
          <span>实吃</span>
        </div>
      </div>
      <div className={s.chartCols}>
        {split.map((row) => (
          <button
            key={row.n}
            type="button"
            aria-label={details(row)}
            aria-pressed={row.n === current.n}
            onPointerEnter={() => setChosen(row.n)}
            onFocus={() => setChosen(row.n)}
            onClick={() => setChosen(row.n)}
          >
            <svg aria-hidden="true" viewBox="0 0 52 78" preserveAspectRatio="none">
              {[row.plan, row.actual].map((value, i) => {
                const x = i === 0 ? 12 : 28
                const height = Math.max(2, ((value ?? 0) * 70) / high)
                return value === undefined ? (
                  <path
                    key={i}
                    d={'M' + x + ' 71h12'}
                    stroke="var(--dim)"
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                  />
                ) : (
                  <rect
                    key={i}
                    x={x}
                    y={72 - height}
                    width="12"
                    height={height}
                    rx="3"
                    fill={i === 0 ? 'var(--gold)' : 'var(--green)'}
                  />
                )
              })}
            </svg>
            <span>第{row.n}餐</span>
          </button>
        ))}
      </div>
      <figcaption aria-live="polite">{details(current)}</figcaption>
    </figure>
  )
}

export function Planner({ changed }: { changed: () => void }) {
  const { day, brain, lib } = useApp()
  const count = mealsPerDay(day)
  const menu = day.menu ?? []
  const target = brain.target
  const planned = menu.length ? mealTotal(menu, lib) : undefined
  const deviation = planned ? menuDeviation(planned, target) : 0
  const recorded = new Set(day.meals.map((m) => m.meal))
  const known = new Set(day.meals.map((m) => m.id))
  const pending = menu.filter((m) => !recorded.has(m.meal) && !known.has(m.id))
  const forecast = day.meals.length && pending.length ? mealTotal([...day.meals, ...pending], lib) : undefined
  const [list, setList] = useState(false)
  const [decision, ask] = useState<Decision>()
  function changeCount(n: 5 | 6) {
    if (n === count) return
    const change = () => {
      if (
        !editDay((d) => {
          if (n === 5) for (const item of d.menu ?? []) if (item.meal === 6) item.meal = 5
          d.mealCount = n
        })
      )
        return false
      notify('已切换为 ' + n + ' 餐，实吃不变')
      changed()
      return true
    }
    if (n === 5 && menu.some((m) => m.meal === 6)) {
      ask({
        title: '把计划合并为 5 餐？',
        body: '第 6 餐计划会并入第 5 餐，食材和总量不变。原第 6 餐的实吃仍单列。切回 6 餐时可手动重新分配。',
        accept: '合并计划',
        submit: change,
      })
    } else change()
  }
  function generate(theme: (typeof menus)[number]) {
    const plan = buildMenu(theme.id, count, target, lib)
    const forecast = mealTotal(plan, lib)
    const mismatch = menuDeviation(forecast, target)
    const create = () => {
      if (!patchDay({ mealCount: count, menu: plan })) return false
      notify('已生成 ' + count + ' 餐计划，实吃不变')
      changed()
      return true
    }
    if (menu.length || mismatch > 0.03) {
      ask({
        title: mismatch > 0.03 ? '这套餐单与目标有差距' : '替换全天计划？',
        body: (
          <>
            <p>
              {theme.name} · {count} 餐 · 按 {target.kcal} kcal 目标配餐。
            </p>
            <p>{theme.summary}</p>
            {mismatch > 0.03 && (
              <p className="gold">
                按常用份量生成约 {Math.round(forecast.kcal)} kcal。热量与三大营养素中最大偏差为{' '}
                {fmt(mismatch * 100)}%。请先核对目标，也可更换搭配。确认后用作可编辑的草稿。
              </p>
            )}
            {menu.length > 0 && <p>原计划和手动调整会被替换，实吃、汇总和饮水保留。</p>}
          </>
        ),
        accept: '确认生成',
        submit: create,
      })
    } else create()
  }
  return (
    <Card className={s.planner}>
      <Title
        icon={<ChefHat size={20} />}
        action={
          <Segments
            label="全天餐次"
            items={[
              { value: '5', label: '5 餐' },
              { value: '6', label: '6 餐' },
            ]}
            value={count === 5 ? '5' : '6'}
            onChange={(v) => changeCount(v === '5' ? 5 : 6)}
          />
        }
      >
        餐单实验室
      </Title>
      <div className={s.themes} role="group" aria-label="生成餐单">
        {menus.map((theme, index) => (
          <button
            key={theme.id}
            type="button"
            aria-label={'生成餐单 · ' + theme.name}
            title={theme.summary}
            onClick={() => generate(theme)}
          >
            <MealPhoto index={index} />
            <b>{theme.name}</b>
          </button>
        ))}
      </div>
      <p className="meta">
        点选方案，按当天目标生成 {count} 餐计划。{planned ? '更换前会请你确认。' : '确认吃过后才计入摄入。'}
      </p>
      <details className={s.ingredients}>
        <summary>配餐思路与过敏原</summary>
        {menus.map((theme) => (
          <p className="meta" key={theme.id}>
            <b>{theme.name}</b> {theme.summary}
          </p>
        ))}
      </details>
      {planned && (
        <>
          <div className={s.planHead}>
            <h3>全天计划</h3>
            <Button variant="outline" className="small" onClick={() => setList(true)}>
              <ShoppingBasket />
              备餐清单
            </Button>
          </div>
          {deviation > 0.03 && (
            <p className="gold" role="status">
              计划与当前目标的最大偏差为 {fmt(deviation * 100)}
              %。先核对目标，再按下表差额调整食材或换一套搭配。别为追数字一次吃下过大份量。
            </p>
          )}
          <table className={s.planTable} aria-label="全天计划与目标差值">
            <thead>
              <tr>
                <th>营养素</th>
                <th>计划</th>
                <th>目标</th>
                <th>差额</th>
              </tr>
            </thead>
            <tbody>
              {(['kcal', ...macroKeys] as const).map((k) => {
                const places = k === 'kcal' ? 0 : 1
                return (
                  <tr key={k}>
                    <th scope="row">{k === 'kcal' ? '热量 kcal' : nutrientText[k].name + ' g'}</th>
                    <td>{round(planned[k], places)}</td>
                    <td>{target[k]}</td>
                    <td>{signed(round(planned[k] - target[k], places), places)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="meta">计划与实吃分开。油、盐和酱料按实际用量补记。</p>
          {forecast && (
            <p className={s.forecast}>
              按计划吃完剩余 {new Set(pending.map((m) => m.meal)).size} 餐，全天约{' '}
              <strong>{Math.round(forecast.kcal)} kcal</strong>。已记餐次只算实吃。
            </p>
          )}
        </>
      )}
      <MealChart />
      <Basis topic="食材、生熟换算与能量核对" label="配餐与换算依据">
        <p>
          按当天蛋白质、碳水和脂肪目标调整各食材的克数，为保留食谱的常用份量，对单项用量设限，再按整克微调。若热量或三大营养素中任何一项偏离目标超过
          3%，会提示复核。纤维和钠钾单独核对。
        </p>
      </Basis>
      {planned && (
        <Button
          className={'small ' + s.clearPlan}
          variant="ghost"
          onClick={() =>
            ask({
              title: '清空当天计划？',
              body: '将移除计划中的 ' + menu.length + ' 项食材，保留实吃、汇总和饮水。',
              accept: '清空计划',
              submit: () => {
                if (
                  !editDay((d) => {
                    delete d.menu
                  })
                )
                  return false
                notify('已清空当天计划，原摄入保留')
                changed()
                return true
              },
            })
          }
        >
          <Trash2 />
          清空计划
        </Button>
      )}
      {list && <ShoppingList close={() => setList(false)} />}
      {decision && <Confirm value={decision} close={() => ask(undefined)} />}
    </Card>
  )
}

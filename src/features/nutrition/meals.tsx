import { useId, useState } from 'react'
import {
  ArrowRightLeft,
  Check,
  ChevronDown,
  ClipboardList,
  Pencil,
  Plus,
  Undo2,
  Utensils,
} from 'lucide-react'
import { menus } from '@/data/menu'
import type { Recipe } from '@/data/menu'
import { groupedMenu, macroKeys, mealTotal } from '@/lib/mealPlan'
import { mealInProgress } from '@/lib/diet'
import { round, uid } from '@/lib/time'
import { editDay, notify, useApp } from '@/state'
import type { Library, Meal } from '@/types'
import { Button, Card, Empty, Gloss, Segments, Tag, Title } from '@/ui'
import { Planner } from './planner'
import { Confirm, MacroLine, MealPhoto, mealsPerDay, Totals } from './shared'
import type { Decision, OpenFood, Scope } from './shared'
import s from './nutrition.module.css'

const recipeKey = (ids: string[]) =>
  ids
    .filter((id) => id !== 'salt')
    .sort()
    .join('/')
const templates = menus.flatMap((theme) =>
  ([5, 6] as const).map((count) =>
    groupedMenu(theme, count).map((recipe) => ({ key: recipeKey(recipe.items.map(([id]) => id)), recipe })),
  ),
)
const fallbackRecipes = new Map<string, Recipe>()
for (const { key, recipe } of templates.flat()) {
  if (!fallbackRecipes.has(key)) fallbackRecipes.set(key, recipe)
}

// Two menus share some ingredient lists. Resolve the recipe title and method
// against the other meals without storing UI-only template IDs in the diary.
function recipesFor(items: Meal[], fallback: Meal[] = []) {
  const keys = Array.from({ length: 6 }, (_, i) => {
    const own = items.filter((m) => m.meal === i + 1)
    const rows = own.length ? own : fallback.filter((m) => m.meal === i + 1)
    return recipeKey(rows.map((m) => m.foodId))
  })
  const score = (template: (typeof templates)[number]) =>
    template.filter(({ key }, i) => keys[i] === key).length
  const closest = templates.reduce((best, next) => (score(next) > score(best) ? next : best))
  return new Map(closest.map(({ key, recipe }) => [key, recipe]))
}
type Guides = Record<Scope, Map<string, Recipe>>
const photoMap = [
  ['oats', 4],
  ['salmon', 5],
  ['cod', 3],
  ['lean-beef', 1],
  ['chicken', 0],
  ['tofu', 2],
  ['egg', 6],
  ['egg-white', 6],
  ['whey-powder', 7],
  ['banana', 7],
  ['broccoli', 8],
  ['spinach', 8],
] as const
function describe(rows: Meal[], lib: Library, guide: Map<string, Recipe>) {
  const ids = rows.map((m) => m.foodId)
  const key = recipeKey(ids)
  const recipe = guide.get(key) ?? fallbackRecipes.get(key)
  const photo = photoMap.find(([id]) => ids.includes(id))?.[1]
  const foodNames = Array.from(new Set(ids.map((id) => lib.food[id].name.split('（')[0])))
  return {
    name: recipe?.title ?? foodNames.slice(0, 2).join('、') + (foodNames.length > 2 ? '等' : ''),
    note: recipe?.note,
    photo,
  }
}
function sameItems(a: Meal[], b: Meal[]) {
  const snapshot = (rows: Meal[]) =>
    rows
      .map((m) => [m.foodId, m.grams, m.cooked, m.cooked ? m.yieldFactor : ''].join('_'))
      .sort()
      .join('/')
  return snapshot(a) === snapshot(b)
}
// Confirmed entries share their plan IDs. A separately logged item can
// account for one matching food in the same meal even if its weight changed.
function unloggedItems(plan: Meal[], all: Meal[], n: number) {
  const loggedIds = new Set(all.map((m) => m.id))
  const locallyAdded = all.filter((m) => m.meal === n && !plan.some((p) => p.id === m.id))
  return plan.filter((p) => {
    if (loggedIds.has(p.id)) return false
    const match = locallyAdded.findIndex((m) => m.foodId === p.foodId)
    if (match < 0) return true
    locallyAdded.splice(match, 1)
    return false
  })
}
type Selection = { n: number; scope: Scope }
type SlotProps = {
  n: number
  count: 5 | 6
  guides: Guides
  open?: Selection
  select: (choice?: Selection) => void
  edit: OpenFood
  request: (decision: Decision) => void
}

function MealSlot({ n, count, guides, open, select, edit, request }: SlotProps) {
  const { day, lib } = useApp()
  const actual = day.meals.filter((m) => m.meal === n)
  const plan = day.menu?.filter((m) => m.meal === n) ?? []
  const logged = actual.length > 0
  const planned = plan.length > 0
  const different = logged && planned && !sameItems(actual, plan)
  const active = open?.n === n
  const scope = active ? open.scope : logged ? 'meals' : 'menu'
  const current = scope === 'meals' ? actual : plan
  const mainRows = logged ? actual : plan
  const dish = describe(mainRows, lib, guides[logged ? 'meals' : 'menu'])
  const value = mealTotal(mainRows, lib)
  const note = active ? describe(current, lib, guides[scope]).note : undefined
  const remaining = different ? unloggedItems(plan, day.meals, n) : []
  const complete = () => {
    if (day.meals.length + remaining.length > 200) {
      notify('实吃最多 200 项，请先合并部分记录。', 'gold')
      return
    }
    request({
      title: '补记第 ' + n + ' 餐的 ' + remaining.length + ' 项食材？',
      body: (
        <>
          <p>保留已有实吃份量，再按计划记入以下食材。</p>
          {remaining.map((item) => {
            const food = lib.food[item.foodId]
            return (
              <p key={item.id} className="meta">
                {food.name} · {item.cooked ? '熟重' : food.basis} {round(item.grams, 2)} g
              </p>
            )
          })}
          <p>合计增加约 {Math.round(mealTotal(remaining, lib).kcal)} kcal。</p>
        </>
      ),
      accept: '确认补记',
      preserving: true,
      submit: () => {
        if (
          !editDay((d) => {
            d.meals.push(...remaining.map((item) => ({ ...item })))
            delete d.macros
          })
        )
          return false
        select({ n, scope: 'meals' })
        notify('已补记 ' + remaining.length + ' 项，原实吃保留')
        return true
      },
    })
  }
  const toggle = () => select(active ? undefined : { n, scope: logged ? 'meals' : 'menu' })
  const add = (where: Scope) => edit({ scope: where, meal: n })
  const overPlan = n > count
  const confirmMeal = () => {
    const existing = day.meals.filter((m) => m.meal !== n)
    if (existing.length + plan.length > 200) {
      notify('实吃最多 200 项，请先合并部分记录。', 'gold')
      return
    }
    const ids = new Set(existing.map((m) => m.id))
    const moved = plan.some((item) => ids.has(item.id))
    const apply = () => {
      if (
        !editDay((d) => {
          const keep = d.meals.filter((m) => m.meal !== n)
          const next = plan.map((item) => ({ ...item, id: ids.has(item.id) ? uid() : item.id }))
          d.meals = [...keep, ...next]
          delete d.macros
        })
      )
        return false
      notify('第 ' + n + ' 餐已记入实吃 · ' + Math.round(mealTotal(plan, lib).kcal) + ' kcal')
      select(undefined)
      return true
    }
    if (logged || day.macros || moved) {
      request({
        title: day.macros ? '改为逐餐记录？' : logged ? '用计划更新本餐实吃？' : '确认再记一次？',
        body: (
          <>
            {day.macros && <p>将清除全天汇总，从这餐开始按实吃明细计算摄入。原计划和饮水保留。</p>}
            {logged && (
              <p>
                将用本餐计划替换第 {n} 餐现有的 {actual.length} 项实吃，其他餐次保留。
              </p>
            )}
            {moved && <p>部分食材已经移到其他餐次，继续会再次计入，请确认确实又吃了一份。</p>}
            <p>
              本次记录为第 {n} 餐，共 {plan.length} 项，约 {Math.round(mealTotal(plan, lib).kcal)} kcal。
            </p>
          </>
        ),
        accept: day.macros ? '清除汇总并记录' : logged ? '确认替换' : '确认再记',
        submit: apply,
      })
    } else apply()
  }
  const undo = () =>
    request({
      title: '撤回第 ' + n + ' 餐实吃？',
      body:
        '将删除本餐全部 ' +
        actual.length +
        ' 项实吃明细，约 ' +
        Math.round(value.kcal) +
        ' kcal。计划和其他餐次保留。',
      accept: '撤回实吃',
      submit: () => {
        if (
          !editDay((d) => {
            d.meals = d.meals.filter((m) => m.meal !== n)
          })
        )
          return false
        select(undefined)
        notify('已撤回第 ' + n + ' 餐实吃')
        return true
      },
    })
  return (
    <section className={s.mealSlot} data-expanded={active}>
      <div className={s.mealHead}>
        <button className={s.mealToggle} type="button" aria-expanded={active} onClick={toggle}>
          {dish.photo === undefined ? (
            <span className={s.blankPhoto}>
              <Utensils size={20} />
            </span>
          ) : (
            <MealPhoto index={dish.photo} />
          )}
          <span className={s.mealName}>
            <span className="meta">
              第 {n} 餐
              {overPlan
                ? ' · 原实吃'
                : mainRows.length
                  ? ' · ' + (logged ? '实吃 ' : '计划 ') + Math.round(value.kcal) + ' kcal'
                  : ''}
            </span>
            <strong>{dish.name || '尚未安排'}</strong>
            {mainRows.length > 0 && <MacroLine value={value} />}
          </span>
          {logged && (
            <span className={s.eaten}>
              <Check size={15} />
              {different ? '已记' : '已吃'}
              {different && <small>与计划不同</small>}
            </span>
          )}
          <ChevronDown className={s.chevron} size={17} />
        </button>
        {!logged &&
          (planned ? (
            <Button
              className="small"
              variant="outline"
              onClick={confirmMeal}
              aria-label={'确认第 ' + n + ' 餐已吃'}
            >
              <Check />
              确认已吃
            </Button>
          ) : (
            <Button variant="ghost" className="small" onClick={() => add('menu')}>
              <Plus />
              加食材
            </Button>
          ))}
      </div>
      {active && (
        <div className={s.breakdown}>
          <div className="between">
            {overPlan ? (
              <Tag tone="green">原第 {n} 餐实吃</Tag>
            ) : (
              <Segments
                items={[
                  { value: 'menu', label: '计划 ' + plan.length },
                  { value: 'meals', label: '实吃 ' + actual.length },
                ]}
                value={scope}
                onChange={(next) => select({ n, scope: next })}
                label={'第 ' + n + ' 餐明细'}
              />
            )}
            {!overPlan && (
              <Button className="small" variant="ghost" onClick={() => add(scope)}>
                <Plus />
                加食材
              </Button>
            )}
          </div>
          {current.length > 0 ? (
            <div className={s.foodItems}>
              {current.map((item) => {
                const food = lib.food[item.foodId]
                const change = { entry: item, scope, meal: n }
                return (
                  <div className={s.foodItem} key={item.id}>
                    <button
                      type="button"
                      className={s.itemEdit}
                      onClick={() => edit(change)}
                      aria-label={'修改' + food.name + '的份量和餐次'}
                    >
                      <span>{food.name}</span>
                      <span>
                        <small>{item.cooked ? '熟重' : food.basis}</small> {round(item.grams, 2)} g{' '}
                        <Pencil size={15} />
                      </span>
                    </button>
                    {macroKeys.some((key) => food[key] > 0) && (
                      <Button
                        aria-label={'等量替换' + food.name}
                        title="等量替换"
                        variant="ghost"
                        className="square"
                        onClick={() => edit({ ...change, swap: true })}
                      >
                        <ArrowRightLeft />
                      </Button>
                    )}
                  </div>
                )
              })}
              <Totals value={mealTotal(current, lib)} label={scope === 'menu' ? '本餐计划' : '本餐实吃'} />
              {note && (
                <p className="meta">
                  <Gloss>{note}</Gloss>
                </p>
              )}
            </div>
          ) : (
            <p className="meta">
              {scope === 'menu'
                ? '没有计划食材，点“加食材”自行配餐。'
                : day.macros
                  ? '正在使用全天汇总。记入实吃前需确认切换。'
                  : '尚未记录这餐，按计划吃完后点“确认已吃”。'}
            </p>
          )}
          {logged && (
            <div className={s.mealActions}>
              <Button variant="ghost" className="small" onClick={undo}>
                <Undo2 />
                撤回实吃
              </Button>
              {remaining.length > 0 && (
                <Button variant="outline" className="small" onClick={complete}>
                  补记计划 {remaining.length} 项
                </Button>
              )}
              {different && (
                <Button variant="outline" className="small" onClick={confirmMeal}>
                  按计划更新实吃
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export function Meals({ edit }: { edit: OpenFood }) {
  const { day } = useApp()
  const count = mealsPerDay(day)
  const [selected, select] = useState<Selection>()
  const planAnchor = useId()
  const [decision, ask] = useState<Decision>()
  const last = Math.max(count, ...day.meals.map((m) => m.meal), ...(day.menu ?? []).map((m) => m.meal))
  const empty = !day.meals.length && !day.menu?.length
  const unfinished = mealInProgress(day)
  function setComplete(complete?: boolean) {
    const saved = editDay((d) => {
      if (complete === undefined) delete d.foodComplete
      else d.foodComplete = complete
    })
    if (saved)
      notify(
        complete === undefined
          ? '已恢复按餐次判断'
          : complete
            ? '全天摄入已计入周报'
            : '未记完，暂不计入周报',
      )
  }
  const guides: Guides = { menu: recipesFor(day.menu ?? []), meals: recipesFor(day.meals, day.menu) }
  return (
    <div className={s.lab} data-empty={empty}>
      <Card className={s.ledger}>
        <Title
          icon={<ClipboardList size={20} />}
          action={
            !empty && (
              <Button
                variant="outline"
                className={'small ' + s.mobileMenuLink}
                onClick={() => document.getElementById(planAnchor)?.scrollIntoView({ block: 'start' })}
              >
                {day.menu?.length ? '看计划' : '生成计划'}
              </Button>
            )
          }
          sub={
            day.macros && !day.meals.length
              ? '当前按全天汇总统计，计划仍可编辑。'
              : '点开每餐修改份量、等量替换或撤回实吃。'
          }
        >
          分餐记录
        </Title>
        {day.meals.length > 0 && (
          <div className={s.complete}>
            <span className="meta" role="status">
              {unfinished ? '还在记录，暂不计入周报' : '全天实吃已计入周报'}
            </span>
            <div>
              <Button className="small" variant="ghost" onClick={() => setComplete(unfinished)}>
                {unfinished ? '全天已记完' : '标为未记完'}
              </Button>
              {day.foodComplete !== undefined && (
                <Button className="small" variant="ghost" onClick={() => setComplete()}>
                  恢复自动
                </Button>
              )}
            </div>
          </div>
        )}
        {empty ? (
          <Empty
            action={
              <Button variant="outline" onClick={() => edit({ scope: 'menu', meal: 1 })}>
                <Plus />
                自选食材配餐
              </Button>
            }
          >
            {day.macros ? '已有全天汇总，还没有分餐计划。' : '从一份食材开始，也可以选一套方案生成全天计划。'}
          </Empty>
        ) : (
          <div className={s.mealList}>
            {Array.from({ length: last }, (_, i) => (
              <MealSlot
                key={i}
                n={i + 1}
                count={count}
                guides={guides}
                open={selected}
                select={select}
                request={ask}
                edit={edit}
              />
            ))}
          </div>
        )}
      </Card>
      <div className={s.plannerWrap} id={planAnchor}>
        <Planner changed={() => select(undefined)} />
      </div>
      {decision && <Confirm value={decision} close={() => ask(undefined)} />}
    </div>
  )
}

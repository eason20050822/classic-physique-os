import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, ChevronDown, Heart, SlidersHorizontal } from 'lucide-react'
import { fdcIds } from '@/data'
import { pantry } from '@/data/menu'
import { energy, mealMacros } from '@/lib/diet'
import { equivalent, macroKeys, swaps } from '@/lib/mealPlan'
import type { MacroKey } from '@/lib/mealPlan'
import { normalizeQuery } from '@/lib/search'
import { round, signed } from '@/lib/time'
import { useApp } from '@/state'
import { foodGroups } from '@/types'
import type { Food, Meal } from '@/types'
import { Button, Card, Empty, Modal, Title } from '@/ui'
import { MacroLine, matchesFood, names, nutrientText, SearchBox, Totals } from './shared'
import type { OpenFood } from './shared'
import { PortionEditor } from './portion'
import s from './nutrition.module.css'

type Filters = { query: string; category: string; favorites: boolean }
const initial: Filters = { query: '', category: '', favorites: false }

function useFilters() {
  const [filters, setFilters] = useState(initial)
  const [shown, setShown] = useState(18)
  const { profile } = useApp()
  const active = !!(filters.query || filters.category || filters.favorites)
  const update = (next: Partial<Filters>) => {
    setFilters({ ...filters, ...next })
    setShown(18)
  }
  const matches = (food: Food) =>
    (!filters.category || filters.category === food.category) &&
    (!filters.favorites || profile.favorites.includes(food.id)) &&
    matchesFood(food, filters.query)
  const reset = () => update(initial)
  const controls = (
    <div className={s.searchTools}>
      <SearchBox
        query={filters.query}
        update={(query) => update({ query })}
        label="搜索食材、中英文名或 FDC 编号"
      />
      <div className={s.searchActions}>
        <select
          aria-label="食材分类"
          value={filters.category}
          onChange={(e) => update({ category: e.target.value })}
        >
          <option value="">全部分类</option>
          {foodGroups.map((category) => (
            <option key={category}>{category}</option>
          ))}
        </select>
        <Button
          aria-pressed={filters.favorites}
          variant={filters.favorites ? 'outline' : 'soft'}
          onClick={() => update({ favorites: !filters.favorites })}
        >
          <Heart fill={filters.favorites ? 'currentColor' : 'none'} />
          收藏
        </Button>
        {active && (
          <Button variant="ghost" onClick={reset}>
            重置
          </Button>
        )}
      </div>
    </div>
  )
  const more = (count: number) =>
    shown < count && (
      <Button className={s.more} onClick={() => setShown((n) => n + 18)}>
        <ChevronDown />
        再显示 {Math.min(18, count - shown)} 项
      </Button>
    )
  const empty = (
    <Empty action={active ? <Button onClick={reset}>清空筛选</Button> : undefined}>
      {filters.favorites ? '没有符合条件的收藏，打开食材即可收藏。' : '没有匹配的食材，换个名称或分类试试。'}
    </Empty>
  )
  return { controls, matches, filters, shown, more, empty, active }
}
type SearchState = ReturnType<typeof useFilters>

function FoodList({ search, choose }: { search: SearchState; choose: (item: Food) => void }) {
  const { lib, profile } = useApp()
  const query = normalizeQuery(search.filters.query)
  const rank = (food: Food) => {
    if (query) {
      if (query === normalizeQuery(food.name) || query === food.id || query === String(fdcIds[food.id]))
        return 0
      if (normalizeQuery(food.name).startsWith(query)) return 1
      if (normalizeQuery(food.name).includes(query)) return 2
    }
    return profile.favorites.includes(food.id) ? 3 : pantry[food.id] ? 4 : 5
  }
  const list = lib.foods.filter(search.matches).sort((a, b) => rank(a) - rank(b))
  return (
    <div className={s.foodList}>
      {search.controls}
      <div className={'between ' + s.listSummary}>
        <span className="meta" role="status">
          共 {list.length} 项 · 每 100 g 可食部分
        </span>
        <span className="meta">选择食材查看详情并记录</span>
      </div>
      {list.length === 0 ? (
        search.empty
      ) : (
        <>
          <div className={s.foodGrid}>
            {list.slice(0, search.shown).map((f) => (
              <button key={f.id} type="button" className={s.foodRow} onClick={() => choose(f)}>
                <span className={s.foodTitle}>
                  <strong>
                    {f.name}
                    {profile.favorites.includes(f.id) && (
                      <Heart className="gold" fill="currentColor" size={14} aria-label="已收藏" />
                    )}
                  </strong>
                  <span className="meta">{Math.round(energy(f))} kcal</span>
                </span>
                <span className={s.foodInfo}>
                  {f.category} · {f.basis} · <span lang="en">{names[f.id]}</span>
                </span>
                <MacroLine value={f} />
              </button>
            ))}
          </div>
          {search.more(list.length)}
        </>
      )}
    </div>
  )
}
export function Pantry({ choose }: { choose: (item: Food) => void }) {
  const search = useFilters()
  return (
    <Card>
      <Title icon={<BookOpen size={20} />}>食材库</Title>
      <FoodList search={search} choose={choose} />
    </Card>
  )
}

type SwapOptions = { key?: MacroKey; unrestricted?: boolean }
function SwapList({
  entry,
  search,
  choose,
  options,
  update,
}: {
  entry: Meal
  search: SearchState
  choose: (item: Meal) => void
  options: SwapOptions
  update: (options: SwapOptions) => void
}) {
  const { lib } = useApp()
  const food = lib.food[entry.foodId]
  const initialKey = macroKeys.reduce((key, next) => (food[key] >= food[next] ? key : next))
  const key = options.key ?? initialKey
  const current = mealMacros(entry, food)
  const suggestions = swaps(entry, lib, key)
  const unrestricted = options.unrestricted
  const selectAll = search.active || unrestricted || !suggestions.length
  const wide = selectAll
    ? lib.foods
        .flatMap((f) => {
          if (f.id === food.id || !search.matches(f)) return []
          const next = equivalent(entry, food, f, key)
          if (!next) return []
          const macros = mealMacros(next, f)
          return [{ next, food: f, macros, score: Math.abs(macros.kcal - current.kcal) }]
        })
        .sort((a, b) => a.score - b.score)
    : []
  const rows = selectAll ? wide : suggestions
  return (
    <div className="stack">
      <Totals
        value={current}
        label={food.name + ' · ' + (entry.cooked ? '熟重' : food.basis) + ' ' + entry.grams + ' g'}
      />
      <div>
        <div className={s.swapKeys} role="group" aria-label="等量替换依据">
          {macroKeys.map((k) => (
            <Button
              key={k}
              aria-pressed={k === key}
              variant={k === key ? 'outline' : 'soft'}
              disabled={food[k] === 0}
              onClick={() => update({ ...options, key: k })}
            >
              等{nutrientText[k].name}
            </Button>
          ))}
        </div>
        <p className="meta">
          只匹配{nutrientText[key].name}，下方显示其他营养素和热量的变化。选择后可再改份量。
        </p>
      </div>
      {search.controls}
      <div>
        <div className="between">
          <span className="meta" role="status">
            {selectAll ? '全部可换食材' : '相近份量优先'} · {rows.length} 项
          </span>
          {!search.active && suggestions.length > 0 && (
            <Button
              className="small"
              variant="ghost"
              onClick={() => update({ ...options, unrestricted: !unrestricted })}
            >
              <SlidersHorizontal />
              {unrestricted ? '只看相近份量' : '全部可换食材'}
            </Button>
          )}
        </div>
        {selectAll && <p className="meta">按当前称重基准折算。结果只做数值比较，留意份量和实际吃法。</p>}
      </div>
      {rows.length === 0 ? (
        <Empty>没有能按该营养素换算的食材，试试其他分类或等量条件。</Empty>
      ) : (
        <div className={s.foodGrid}>
          {rows.slice(0, search.shown).map(({ food: nextFood, next, macros }) => (
            <button type="button" key={nextFood.id} className={s.foodRow} onClick={() => choose(next)}>
              <span className={s.foodTitle}>
                <strong>{nextFood.name}</strong>
                <ArrowRight size={17} />
              </span>
              <span className="between">
                <span className="gold">
                  {nextFood.basis} {round(next.grams)} g
                </span>
                <span className="meta">{signed(Math.round(macros.kcal - current.kcal), 0)} kcal</span>
              </span>
              <MacroLine value={macros} compare={current} />
            </button>
          ))}
        </div>
      )}
      {search.more(rows.length)}
    </div>
  )
}

export type FoodRequest = Parameters<OpenFood>[0]

export function FoodDialog({ request, close }: { request: FoodRequest; close: () => void }) {
  const { day, lib } = useApp()
  const search = useFilters()
  const entry = request.entry && day[request.scope]?.find((m) => m.id === request.entry?.id)
  const [options, setOptions] = useState<SwapOptions>({})
  const [pick, setPick] = useState<{ food: Food; copy?: Meal }>()
  const listRef = useRef<HTMLDivElement>(null)
  const scroll = useRef(0)
  const choose = (food: Food, copy?: Meal) => {
    scroll.current = listRef.current?.closest('dialog')?.scrollTop ?? 0
    setPick({ food, copy })
  }
  useEffect(() => {
    const dialog = listRef.current?.closest('dialog')
    if (dialog && !pick) dialog.scrollTop = scroll.current
  }, [pick])
  const food = pick?.food ?? request.food ?? (!request.swap && entry ? lib.food[entry.foodId] : undefined)
  const canReturn = !!pick
  const scopeLabel = request.scope === 'menu' ? '计划' : '实吃'
  const title = food
    ? request.swap
      ? '确认等量替换'
      : entry
        ? '修改' + scopeLabel + '份量'
        : '记录食物'
    : request.swap
      ? '等量替换'
      : '添加食物'
  return (
    <Modal
      key={food?.id ?? 'list'}
      open
      wide={!food}
      title={
        <span className={s.dialogTitle}>
          {canReturn && (
            <Button
              variant="ghost"
              className="square"
              aria-label="返回搜索结果"
              onClick={() => setPick(undefined)}
            >
              <ArrowLeft />
            </Button>
          )}
          {title}
        </span>
      }
      onClose={close}
    >
      {request.entry && !entry ? (
        <Empty>食材记录已更改，请关闭并重新选择。</Empty>
      ) : food ? (
        <PortionEditor
          key={JSON.stringify(entry)}
          food={food}
          scope={request.scope}
          meal={request.meal}
          entry={entry}
          replacement={pick?.copy}
          close={close}
        />
      ) : (
        <div ref={listRef}>
          {entry && request.swap ? (
            <SwapList
              entry={entry}
              search={search}
              options={options}
              update={setOptions}
              choose={(copy) => choose(lib.food[copy.foodId], copy)}
            />
          ) : (
            <FoodList search={search} choose={choose} />
          )}
        </div>
      )}
    </Modal>
  )
}

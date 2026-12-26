import { useState } from 'react'
import { Check, Heart, RotateCcw, Scale, Trash2 } from 'lucide-react'
import { fdcIds } from '@/data'
import { foodSource } from '@/data/sources'
import { energy, mealMacros, nutrients, rawGrams } from '@/lib/diet'
import { convertedWeight, mealTotal } from '@/lib/mealPlan'
import { round, signed, uid } from '@/lib/time'
import { editDay, editProfile, notify, useApp } from '@/state'
import { MealSchema } from '@/types'
import type { Food, Meal } from '@/types'
import { Button, Field, Gloss, Num, Segments, Tag } from '@/ui'
import { Basis, Confirm, mealsPerDay, names, nutrientText, Reference, Totals } from './shared'
import type { Decision, Scope } from './shared'
import s from './nutrition.module.css'

function Details({ food }: { food: Food }) {
  const { profile } = useApp()
  const liked = profile.favorites.includes(food.id)
  return (
    <div className={s.foodHeader}>
      <div className="between">
        <h3>{food.name}</h3>
        <Button
          variant="ghost"
          className="square"
          aria-label={liked ? '取消收藏食材' : '收藏食材'}
          aria-pressed={liked}
          onClick={() => {
            if (
              editProfile((p) => {
                p.favorites = liked ? p.favorites.filter((id) => id !== food.id) : [...p.favorites, food.id]
              })
            ) {
              notify(liked ? '已取消收藏' : '已收藏' + food.name)
            }
          }}
        >
          <Heart className={liked ? 'gold' : undefined} fill={liked ? 'currentColor' : 'none'} />
        </Button>
      </div>
      <p className="meta" lang="en">
        {names[food.id]}
      </p>
      <div className={s.foodFacts}>
        <div className="between">
          <span>
            {food.category} · 每 100 g {food.basis}
          </span>
          <b>{Math.round(energy(food))} kcal</b>
        </div>
        <dl>
          {nutrients.map((k) => (
            <div key={k}>
              <dt>{nutrientText[k].name}</dt>
              <dd>
                {food[k]} {nutrientText[k].unit}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p>
        <Gloss>{food.note}</Gloss>
      </p>
      <Reference href={foodSource(fdcIds[food.id])} title={'USDA · FDC ' + fdcIds[food.id]} />
    </div>
  )
}

function Batch({
  food,
  ratio,
  update,
}: {
  food: Food
  ratio?: number
  update: (n: number | undefined) => void
}) {
  const [raw, setRaw] = useState<number>()
  const [cooked, setCooked] = useState<number>()
  const factor = raw !== undefined && cooked !== undefined && raw > 0 && cooked > 0 ? cooked / raw : undefined
  const valid = factor !== undefined && factor >= 0.1 && factor <= 10
  return (
    <div className={s.batch}>
      <div className={s.batchNumber}>
        <Num
          label={'出成率（熟重 ÷ ' + food.basis + '）'}
          min={0.1}
          max={10}
          required
          value={ratio}
          onChange={update}
        />
        <Button variant="ghost" onClick={() => update(food.yieldFactor)}>
          <RotateCcw />
          默认 {food.yieldFactor}
        </Button>
      </div>
      <details>
        <summary>
          <Scale size={16} />
          用整锅净重校准
        </summary>
        <div className={s.formGrid}>
          <Num label={'整锅' + food.basis} unit="g" value={raw} onChange={setRaw} />
          <Num label="整锅熟重" unit="g" value={cooked} onChange={setCooked} />
        </div>
        <div className="between">
          <small>
            {valid ? '出成率约 ' + round(factor, 4) : '请填同一批食材的两次净重，出成率在 0.1～10 之间。'}
          </small>
          <Button
            className="small"
            disabled={!valid}
            variant="outline"
            onClick={(e) => {
              if (valid) {
                update(round(factor, 4))
                const editor = e.currentTarget.closest('details')
                if (editor) editor.open = false
              }
            }}
          >
            套用本项
          </Button>
        </div>
      </details>
    </div>
  )
}

type EditorProps = {
  food: Food
  scope: Scope
  meal: number
  entry?: Meal
  replacement?: Meal
  close: () => void
}
export function PortionEditor({
  food,
  scope: initialScope,
  meal: initialMeal,
  entry,
  replacement,
  close,
}: EditorProps) {
  const { day, lib, brain } = useApp()
  const [decision, ask] = useState<Decision>()
  const [scope, setScope] = useState(initialScope)
  const [freshId] = useState(uid)
  const old = replacement ?? entry
  const [meal, setMeal] = useState(entry?.meal ?? initialMeal)
  const [grams, setGrams] = useState<number | undefined>(old?.grams ?? food.portion)
  const [cooked, setCooked] = useState(old?.cooked ?? false)
  const [ratio, setRatio] = useState<number | undefined>(old?.yieldFactor ?? food.yieldFactor)
  const actual = scope === 'meals'
  const label = actual ? '实吃' : '计划'
  const rows = day[scope] ?? []
  const count = Math.max(mealsPerDay(day), entry?.meal ?? 0)
  const chosenMeal = Math.min(meal, count)
  const invalidRatio = cooked && (ratio === undefined || !Number.isFinite(ratio) || ratio < 0.1 || ratio > 10)
  const check = MealSchema.safeParse({
    id: entry?.id ?? freshId,
    foodId: food.id,
    grams,
    cooked,
    meal: chosenMeal,
    ...(cooked ? { yieldFactor: ratio } : {}),
  })
  const next = check.success && !invalidRatio ? check.data : undefined
  const previous = entry ? mealMacros(entry, lib.food[entry.foodId]) : undefined
  const after = next ? mealTotal([...rows.filter((m) => m.id !== next.id), next], lib) : undefined
  const full = !entry && rows.length >= 200
  const target = brain.target
  const save = (item: Meal) => {
    if (
      !editDay((d) => {
        const items = d[scope] ?? []
        if (entry) {
          const position = items.findIndex((m) => m.id === entry.id)
          if (position < 0) throw new Error('该条目已改变，请重新打开餐单。')
          items[position] = item
        } else items.push(item)
        d[scope] = items
        if (!actual) d.mealCount ??= count === 6 ? 6 : 5
        if (actual) delete d.macros
      })
    )
      return false
    notify(
      (replacement ? '已替换为' : entry ? '已更新' : '已添加') +
        food.name +
        ' · 第 ' +
        chosenMeal +
        ' 餐' +
        label,
    )
    close()
    return true
  }
  const remove = () => {
    if (!entry) return
    ask({
      title: '删除这项' + label + '？',
      body:
        '将从第 ' +
        entry.meal +
        ' 餐' +
        label +
        '移除' +
        lib.food[entry.foodId].name +
        '，' +
        (actual ? '计划' : '实吃记录') +
        '保持不变。',
      accept: '确认删除',
      submit: () => {
        if (
          !editDay((d) => {
            d[scope] = (d[scope] ?? []).filter((m) => m.id !== entry.id)
          })
        )
          return false
        notify('已删除该食材的' + label + '记录')
        close()
        return true
      },
    })
  }
  if (decision) return <Confirm inline value={decision} close={() => ask(undefined)} />
  return (
    <form
      className={'stack ' + s.editor}
      onSubmit={(e) => {
        e.preventDefault()
        if (!next || full) return
        if (day.macros && actual && !day.meals.length) {
          ask({
            title: '改为逐餐记录？',
            body: '将清除全天汇总，从这项食物开始计算实吃。当天计划和饮水不变。',
            accept: '清除汇总并记录',
            submit: () => save(next),
          })
        } else save(next)
      }}
    >
      <Details food={food} />
      {entry ? (
        <div className="row">
          <Tag tone={actual ? 'green' : 'gold'}>
            编辑第 {entry.meal} 餐 · {label}
          </Tag>
          <small>{actual ? '计划不变' : '实吃记录不变'}</small>
        </div>
      ) : (
        <Segments
          label="记入位置"
          value={scope}
          items={[
            { value: 'meals', label: '实吃记录' },
            { value: 'menu', label: '餐单计划' },
          ]}
          onChange={setScope}
        />
      )}
      {actual && day.macros && !day.meals.length && (
        <p className={s.notice}>已用全天汇总。改记实吃需确认清除汇总，也可以只加入计划。</p>
      )}
      {food.basis !== '即食' && (
        <div className={s.weigh}>
          <Segments
            label="称量基准"
            value={cooked ? 'cooked' : 'base'}
            items={[
              { value: 'base', label: food.basis },
              { value: 'cooked', label: '熟重' },
            ]}
            onChange={(v) => {
              const usingCooked = v === 'cooked'
              if (usingCooked === cooked) return
              if (next) setGrams(convertedWeight(next, food, usingCooked, ratio ?? food.yieldFactor))
              else setGrams(undefined)
              setCooked(usingCooked)
            }}
          />
          <small>切换时自动换算克数</small>
        </div>
      )}
      <div className={s.formGrid}>
        <Num
          label={cooked ? '熟重' : food.basis + '份量'}
          unit="g"
          value={grams}
          onChange={setGrams}
          min={0.1}
          max={5000}
          required
        />
        <Field label="餐次">
          <select value={chosenMeal} onChange={(e) => setMeal(Number(e.target.value))}>
            {Array.from({ length: count }, (_, i) => (
              <option key={i} value={i + 1}>
                第 {i + 1} 餐
              </option>
            ))}
          </select>
        </Field>
      </div>
      {cooked && <Batch food={food} ratio={ratio} update={setRatio} />}
      {!next && (
        <p role="alert" className="negative">
          {invalidRatio ? '出成率需在 0.1～10 之间。' : '请输入 0.1～5000 g 的份量。'}
        </p>
      )}
      {next && after && (
        <div aria-live="polite">
          {replacement && entry && (
            <p className="meta">
              原食材 · {lib.food[entry.foodId].name} {entry.grams} g，
              {entry.cooked ? '熟重' : lib.food[entry.foodId].basis}
            </p>
          )}
          <Totals
            label={
              '这份食物' + (cooked ? ' · 约合' + food.basis + ' ' + round(rawGrams(next, food)) + ' g' : '')
            }
            value={mealMacros(next, food)}
            compare={previous}
          />
          <p className="meta">
            保存后全天{label}约 {Math.round(after.kcal)} kcal，比目标{' '}
            {signed(Math.round(after.kcal - target.kcal), 0)} kcal
          </p>
        </div>
      )}
      <Basis topic="食材、生熟换算与能量核对" label="称量与换算依据" />
      {full && <p className="negative">每天最多 200 项{label}明细，请先合并或移除部分食材。</p>}
      <div className={s.editorActions}>
        {entry && !replacement && (
          <Button variant="ghost" onClick={remove}>
            <Trash2 />
            删除
          </Button>
        )}
        <Button type="submit" variant="gold" disabled={!next || full}>
          <Check />
          {replacement ? '确认替换' : entry ? '保存修改' : actual ? '记入实吃' : '加入计划'}
        </Button>
      </div>
    </form>
  )
}

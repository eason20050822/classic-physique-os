import { ExternalLink, Search, X } from 'lucide-react'
import { useId } from 'react'
import type { ReactNode } from 'react'
import { fdcIds } from '@/data'
import { evidence } from '@/data/evidence'
import foodNames from '@/data/food-names.json'
import { alternateNames } from '@/data/search-words'
import { citation } from '@/data/sources'
import { macroKeys } from '@/lib/mealPlan'
import { normalizeQuery } from '@/lib/search'
import { round, signed } from '@/lib/time'
import type { Day, Food, Intake, Macros, Meal, Tone } from '@/types'
import { Button, Gloss, Modal, Science } from '@/ui'
import s from './nutrition.module.css'

export const names: Record<string, string> = foodNames
export const nutrientText = {
  protein: { name: '蛋白质', unit: 'g', max: 1200, tone: 'blue' },
  carbs: { name: '碳水', unit: 'g', max: 3000, tone: 'gold' },
  fat: { name: '脂肪', unit: 'g', max: 1500, tone: 'green' },
  fiber: { name: '膳食纤维', unit: 'g', max: 500, tone: 'muted' },
  sodium: { name: '钠', unit: 'mg', max: 100000, tone: 'muted' },
  potassium: { name: '钾', unit: 'mg', max: 100000, tone: 'muted' },
} satisfies Record<keyof Macros, { name: string; unit: string; max: number; tone: Tone }>
export type Scope = 'menu' | 'meals'
export type OpenFood = (request: {
  scope: Scope
  meal: number
  food?: Food
  entry?: Meal
  swap?: boolean
}) => void
export function mealsPerDay(day: Day) {
  return day.mealCount ?? (day.menu?.some((m) => m.meal === 6) || day.meals.some((m) => m.meal === 6) ? 6 : 5)
}
export function nextMeal(day: Day) {
  const eaten = new Set(day.meals.map((m) => m.meal))
  const numbers = Array.from({ length: mealsPerDay(day) }, (_, i) => i + 1)
  return (
    numbers.find((n) => !eaten.has(n) && day.menu?.some((m) => m.meal === n)) ??
    numbers.find((n) => !eaten.has(n)) ??
    mealsPerDay(day)
  )
}
export function matchesFood(food: Food, query: string) {
  if (!query.trim()) return true
  const haystack = [
    food.name,
    food.id,
    food.category,
    food.basis,
    names[food.id],
    alternateNames[food.id],
    fdcIds[food.id],
  ]
    .map((v) => normalizeQuery(String(v ?? '')))
    .join(' ')
  return query
    .trim()
    .split(/\s+/)
    .every((token) => haystack.includes(normalizeQuery(token)))
}
export function MealPhoto({ index, className = '' }: { index: number; className?: string }) {
  return (
    <span
      className={s.photo + ' ' + className}
      aria-hidden="true"
      style={{
        backgroundImage: 'url(' + import.meta.env.BASE_URL + 'images/meals.webp)',
        backgroundPosition: [1, 50, 99][index % 3] + '% ' + [0.7, 48, 97][Math.floor(index / 3)] + '%',
      }}
    />
  )
}
export function MacroLine({ value, compare }: { value: Macros; compare?: Macros }) {
  return (
    <span className={s.macroLine}>
      {macroKeys.map((key) => {
        const { name, tone } = nutrientText[key]
        return (
          <span key={key} className={'tone-' + tone}>
            <i />
            {name} {compare ? signed(round(value[key] - compare[key])) : round(value[key])} g
          </span>
        )
      })}
    </span>
  )
}
export function Totals({ value, label, compare }: { value: Intake; label: string; compare?: Intake }) {
  return (
    <div className={s.totals}>
      <div className="between">
        <b>{label}</b>
        <span className="gold">
          {Math.round(value.kcal)} kcal
          {compare && '（' + signed(Math.round(value.kcal - compare.kcal), 0) + '）'}
        </span>
      </div>
      <MacroLine value={value} />
      {compare && (
        <div className={s.deltas}>
          <span>变化</span>
          <MacroLine value={value} compare={compare} />
        </div>
      )}
    </div>
  )
}
export function Reference({ href, title }: { href: string; title?: string }) {
  const source = citation(href)
  return (
    <a className={s.ref} href={href} target="_blank" rel="noreferrer" title={source.name}>
      <ExternalLink size={14} />
      {title ?? '来源 · ' + source.label}
    </a>
  )
}
export function Basis({
  topic,
  label,
  children,
}: {
  topic: '日消耗与碳循环' | '食材、生熟换算与能量核对' | '饮水、钠钾与巅峰周'
  label: string
  children?: ReactNode
}) {
  const doc = evidence.find((item) => item.title === topic)
  return (
    <Science label={label}>
      {children}
      {doc && (
        <>
          <p>
            <Gloss>{doc.method}</Gloss>
          </p>
          <div className={s.references}>
            {doc.links.map(([name, href]) => (
              <Reference key={href} href={href} title={name} />
            ))}
          </div>
        </>
      )}
    </Science>
  )
}
export type Decision = {
  title: string
  body: ReactNode
  accept: string
  submit: () => boolean
  preserving?: boolean
}
export function Confirm({
  value,
  close,
  inline = false,
}: {
  value: Decision
  close: () => void
  inline?: boolean
}) {
  const body = (
    <div className="stack">
      {inline && <h3>{value.title}</h3>}
      <div className={s.message}>{value.body}</div>
      <div className={s.actions}>
        <Button onClick={close}>取消</Button>
        <Button
          variant={value.preserving ? 'gold' : 'danger'}
          onClick={() => {
            if (value.submit()) close()
          }}
        >
          {value.accept}
        </Button>
      </div>
    </div>
  )
  return inline ? (
    body
  ) : (
    <Modal open title={value.title} onClose={close}>
      {body}
    </Modal>
  )
}
export function SearchBox({
  label,
  query,
  update,
}: {
  label: string
  query: string
  update: (q: string) => void
}) {
  const id = useId()
  return (
    <div className={s.search}>
      <Search size={17} aria-hidden="true" />
      <input
        id={id}
        type="text"
        inputMode="search"
        aria-label={label}
        placeholder={label}
        value={query}
        onChange={(e) => update(e.target.value)}
      />
      {query && (
        <button
          type="button"
          aria-label="清空搜索"
          onClick={() => {
            update('')
            document.getElementById(id)?.focus()
          }}
        >
          <X size={17} />
        </button>
      )}
    </div>
  )
}

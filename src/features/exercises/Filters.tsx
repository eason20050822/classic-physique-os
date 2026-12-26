import { useId } from 'react'
import {
  CalendarDays,
  Check,
  ChevronDown,
  HeartPulse,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react'
import { navigate, useApp } from '@/state'
import { curves, joints, kinds, levels } from '@/types'
import { Button, Card, Field } from '@/ui'
import type { Filters } from './catalog'
import { CoachSwaps } from './Swaps'
import s from './index.module.css'

type Props = {
  filters: Filters
  change: (changes: Partial<Filters>) => void
  reset: () => void
  today: number
  favorites: number
  expanded: boolean
  onToggle: () => void
  count: number
  jump: () => void
}

function Select<T extends string>({
  label,
  options,
  value,
  change,
}: {
  label: string
  options: readonly T[]
  value: T | ''
  change: (value: T | '') => void
}) {
  return (
    <Field label={label}>
      <select value={value} onChange={(e) => change(options.find((x) => x === e.currentTarget.value) ?? '')}>
        <option value="">全部</option>
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </Field>
  )
}

function Advanced({ filters: f, change }: Pick<Props, 'filters' | 'change'>) {
  const { lib, brain } = useApp()
  const list = useId()
  const relevant = lib.exercises.filter(
    (e) => (!f.kind || e.kind === f.kind) && (!f.muscle || e.muscle === f.muscle),
  )
  const machines = new Set(relevant.map((e) => e.equipment))
  const regions = new Set(relevant.map((e) => e.region.split(/[·，]/u)[0].trim()))
  const sore = brain.soreJoints
  return (
    <div className={s.advanced}>
      <div className={s.fields}>
        <Select label="器械类型" options={kinds} value={f.kind} change={(kind) => change({ kind })} />
        <Select label="阻力曲线" options={curves} value={f.curve} change={(curve) => change({ curve })} />
        <Select label="动作难度" options={levels} value={f.level} change={(level) => change({ level })} />
        <Field label="主器械">
          <select value={f.equipment} onChange={(e) => change({ equipment: e.currentTarget.value })}>
            <option value="">全部</option>
            {lib.equipment
              .filter((e) => machines.has(e.id) || e.id === f.equipment)
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
          </select>
        </Field>
        <div className={s.region}>
          <Field label="解剖亚区">
            <input
              value={f.region}
              list={list}
              type="search"
              placeholder="如锁骨部、腹横肌"
              onChange={(e) => change({ region: e.currentTarget.value })}
            />
          </Field>
          <datalist id={list}>
            {[...regions].map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </div>
      </div>
      <fieldset className={s.joints}>
        <legend>避开关节</legend>
        <div>
          {joints.map((j) => {
            const selected = f.avoid.includes(j)
            return (
              <button
                key={j}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  change({
                    avoid: selected ? f.avoid.filter((k) => k !== j) : [...f.avoid, j],
                  })
                }
              >
                {selected && <Check size={14} />} {j}
              </button>
            )
          })}
        </div>
        <div className="between">
          <p className="meta">按动作的关节提醒排除，可多选。仍有不适就停。</p>
          {sore.some((j) => !f.avoid.includes(j)) && (
            <Button
              variant="outline"
              className="small"
              onClick={() => change({ avoid: [...new Set([...f.avoid, ...sore])] })}
            >
              <HeartPulse />
              避开本日不适部位
            </Button>
          )}
        </div>
      </fieldset>
    </div>
  )
}

export function FilterPanel({
  filters: f,
  change,
  reset,
  today,
  favorites,
  expanded,
  onToggle,
  count,
  jump,
}: Props) {
  const { lib, brain } = useApp()
  const panel = useId()
  const chips: { text: string; remove: Partial<Filters> }[] = []
  if (f.kind) chips.push({ text: f.kind, remove: { kind: '' } })
  if (f.equipment) chips.push({ text: lib.machine[f.equipment].name, remove: { equipment: '' } })
  if (f.region.trim()) chips.push({ text: f.region.trim(), remove: { region: '' } })
  if (f.curve) chips.push({ text: f.curve, remove: { curve: '' } })
  if (f.level) chips.push({ text: f.level, remove: { level: '' } })
  for (const j of f.avoid) chips.push({ text: '避开' + j, remove: { avoid: f.avoid.filter((x) => x !== j) } })
  const active = !!(f.query || f.saved || f.planned || f.muscle || chips.length)
  return (
    <Card className={s.filters}>
      <div className={s.searchLine}>
        <div className={s.search}>
          <Search size={19} />
          <input
            type="search"
            aria-label="搜索动作"
            value={f.query}
            placeholder="搜索动作、英文名或肌群"
            onChange={(e) => change({ query: e.currentTarget.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.currentTarget.blur()
                jump()
              }
            }}
          />
        </div>
        <Button
          variant={expanded || chips.length ? 'outline' : 'soft'}
          aria-expanded={expanded}
          aria-controls={panel}
          onClick={onToggle}
        >
          <SlidersHorizontal />
          筛选{chips.length > 0 && ' ' + chips.length}
          <ChevronDown />
        </Button>
      </div>
      <div className={s.quick}>
        <Button
          variant={f.planned ? 'outline' : 'ghost'}
          aria-pressed={f.planned}
          onClick={() => change({ planned: !f.planned })}
        >
          <CalendarDays />
          今日计划 <b>{today}</b>
        </Button>
        <Button
          variant={f.saved ? 'outline' : 'ghost'}
          aria-pressed={f.saved}
          onClick={() => change({ saved: !f.saved })}
        >
          <Star fill={f.saved ? 'currentColor' : 'none'} />
          收藏 <b>{favorites}</b>
        </Button>
        <Button variant="ghost" className={s.reset} onClick={reset} disabled={!active}>
          <RotateCcw />
          重置
        </Button>
      </div>
      <div hidden={!expanded} id={panel}>
        {expanded && <Advanced filters={f} change={change} />}
      </div>
      {!expanded && chips.length > 0 && (
        <div className={s.chips}>
          {chips.map(({ text, remove }, i) => (
            <button key={i} type="button" aria-label={'清除筛选 ' + text} onClick={() => change(remove)}>
              <span>{text}</span>
              <X size={14} />
            </button>
          ))}
        </div>
      )}
      {expanded && (
        <Button className={s.apply} variant="gold" onClick={jump}>
          查看 {count} 个结果
        </Button>
      )}
      {brain.pause && (
        <div className={s.pause}>
          <HeartPulse size={17} />
          <span>今天暂停训练，动作卡仅供查阅或补录。</span>
          <Button variant="ghost" className="small" onClick={() => navigate('recovery')}>
            查看恢复
          </Button>
        </div>
      )}
      <CoachSwaps />
    </Card>
  )
}

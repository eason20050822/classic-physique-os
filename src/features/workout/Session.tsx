import { useState } from 'react'
import {
  ArrowLeftRight,
  ArrowDown,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  Dumbbell,
  HeartPulse,
  ListOrdered,
  Plus,
  Search,
  TriangleAlert,
} from 'lucide-react'
import { useApp, navigate, editDay, notify } from '@/state'
import { applyCoachSwaps } from '@/state/session'
import { activityPicture } from '@/data/illustrations'
import { loadGuide } from '@/data/load-guides'
import { alternateNames } from '@/data/search-words'
import { normalizeQuery } from '@/lib/search'
import { swapInfo } from '@/lib/substitution'
import { muscles } from '@/types'
import { Card, Button, Progress, Photo, Modal, Empty, Title, Tag, Insight, Science } from '@/ui'
import type { Workout, Slot } from './model'
import { target } from './model'
import styles from './Session.module.css'

type Pick = (id: string) => void

function DayPicker({ onClose, onChange }: { onClose: () => void; onChange: () => void }) {
  const { brain, day } = useApp()
  const [selected, setSelected] = useState(brain.sessionIndex)
  const [failed, setFailed] = useState(false)
  const choice = brain.plan.days[selected]
  const changed = selected !== brain.sessionIndex
  const manual = day.dayType !== undefined && day.dayType !== choice.type

  function save() {
    if (
      editDay((d) => {
        d.sessionIndex = selected
        d.programId = brain.plan.id
        delete d.dayType
        if (changed) delete d.substitutions
      })
    ) {
      onClose()
      onChange()
      notify('已切换当天安排，原有训练记录保留。')
    } else setFailed(true)
  }
  return (
    <Modal open onClose={onClose} title="选择训练日">
      <div className="stack">
        <div>
          <h3>{brain.plan.name}</h3>
          <p className="meta">仅调整当天，其他日期照常轮转。已记的组会保留，饮食目标随日类型更新。</p>
          {brain.phase === '巅峰周' && (
            <p className="meta gold">以下是常规安排，实际训练量仍按巅峰周日历调整。</p>
          )}
        </div>
        <div className={styles.choices} role="group" aria-label="计划各日">
          {brain.plan.days.map((s, i) => (
            <button key={i} type="button" aria-pressed={selected === i} onClick={() => setSelected(i)}>
              <span className={styles.number}>{String(i + 1).padStart(2, '0')}</span>
              <span>
                <strong>{s.name}</strong>
                <small>
                  {i === brain.sessionIndex && '当前 · '}
                  {s.items.length
                    ? s.items.length + ' 个动作 · ' + s.items.reduce((n, v) => n + v.sets, 0) + ' 组'
                    : '休息日'}
                </small>
              </span>
              {selected === i && <Check size={18} className="gold" />}
            </button>
          ))}
        </div>
        {changed && Object.keys(day.substitutions ?? {}).length > 0 && (
          <p className="meta gold">改练其他日会清除当天的动作替换设置。</p>
        )}
        {manual && (
          <p className="meta gold">
            当天手选的「{day.dayType}」将改回「{choice.type}」。
          </p>
        )}
        {brain.pause && <p className="meta negative">当前建议暂停训练，可调整安排或核对日志。</p>}
        {failed && (
          <p role="alert" className="negative">
            未能切换，已保留所选安排。请核对档案状态。
          </p>
        )}
        <div className={styles.confirm}>
          <Button variant="ghost" onClick={() => navigate('programs', brain.plan.id)}>
            查看计划
          </Button>
          <Button variant="gold" disabled={!changed && !manual} onClick={save}>
            {changed ? '确认切换' : manual ? '恢复计划日类型' : '当前安排'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export function DayHeader({
  workout,
  onChange,
  onJump,
}: {
  workout: Workout
  onChange: () => void
  onJump: () => void
}) {
  const { brain, day } = useApp()
  const [open, setOpen] = useState(false)
  const { goal, done, warmups, unplanned, planned } = workout
  const first = planned[0]
  const complete = goal > 0 && done === goal
  const extras = [unplanned && '额外 ' + unplanned + ' 组', warmups && '热身 ' + warmups + ' 组']
    .filter(Boolean)
    .join(' · ')
  return (
    <>
      <Card className={styles.day}>
        <div className={styles.identity}>
          <Photo index={first ? activityPicture[first.exercise.muscle] : 8} className={styles.cover} />
          <div>
            <p className={styles.kicker}>
              {brain.plan.name} / 第 {brain.sessionIndex + 1} 日
            </p>
            <h2>{brain.session.name}</h2>
            <button type="button" className={styles.readiness} onClick={() => navigate('recovery')}>
              <HeartPulse size={16} />
              <span className={brain.pause ? 'negative' : undefined}>{brain.readinessText}</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
        <div className={styles.progress}>
          {goal > 0 ? (
            <>
              <div className={styles.progressTitle}>
                <div>
                  <strong className={complete ? 'positive' : 'gold'}>{done}</strong>
                  <span> / {goal} 组</span>
                </div>
                <span>
                  {complete ? (
                    <span className="positive">计划已完成</span>
                  ) : (
                    planned.length + ' 个动作 · 正式组'
                  )}
                </span>
                {!complete && (
                  <button className={styles.jump} type="button" onClick={onJump}>
                    {brain.pause || brain.dayType === '休息' || workout.current?.sore ? '去补录' : '去记录'}
                    <ArrowDown size={14} />
                  </button>
                )}
              </div>
              <Progress label="计划内正式组进度" value={done} max={goal} tone={complete ? 'green' : 'gold'} />
            </>
          ) : (
            <p>{brain.pause ? '今天先把恢复放在首位。' : '本日未安排正式训练。'}</p>
          )}
          {extras && <p className="meta">{extras}</p>}
        </div>
        <Button className={styles.dayChoice} onClick={() => setOpen(true)}>
          <CalendarDays size={18} />
          {first ? '切换训练日' : '选择训练日'}
          <ChevronDown size={16} />
        </Button>
      </Card>
      {day.dayType && brain.dayType !== brain.session.type && (
        <div className={styles.caution}>
          <p>
            当前日类型为「{brain.dayType}」，与计划的「{brain.session.type}
            」不同。训练建议和饮食目标沿用手选类型。
          </p>
          <Button variant="outline" onClick={() => setOpen(true)}>
            核对安排
          </Button>
        </div>
      )}
      {open && <DayPicker onClose={() => setOpen(false)} onChange={onChange} />}
    </>
  )
}

export function Safety({ onPick, current }: { onPick: Pick; current?: Slot }) {
  const { brain } = useApp()
  if (brain.pause) {
    const severe = brain.alerts.filter((a) => ['bp', 'glucose', 'stage-review'].includes(a.key))
    const others = brain.alerts.filter((a) => ['joint', 'deload'].includes(a.key))
    return (
      <div className={styles.safety}>
        <div className="row negative">
          <TriangleAlert size={21} />
          <h2>暂停训练</h2>
        </div>
        {(severe.length ? severe : others.slice(0, 1)).map((a) => (
          <Insight key={a.key} advice={a} link={a.to !== 'workout'} />
        ))}
        <p className="meta">下方仅供核对或补录已经完成的组。自动休息计时和替换已暂停。</p>
      </div>
    )
  }
  if (!brain.soreJoints.length || brain.dayType === '休息') return null
  function apply() {
    const next = brain.swaps.find((s) => s.from.id === current?.exercise.id)
    if (applyCoachSwaps() && next) onPick(next.to.id)
  }
  return (
    <Card className={styles.safety}>
      <h3 className="row gold">
        <HeartPulse size={19} />
        {brain.soreJoints.join('、')}有不适，先跳过会痛的动作
      </h3>
      {brain.swaps.length > 0 ? (
        <>
          <div>
            {brain.swaps.map(({ from, to, joints }) => (
              <p key={from.id} className={styles.replacement}>
                <span>{from.name}</span> <ArrowRight size={15} />
                <b>{to.name}</b>
                <small>
                  {joints.join('、')} · {swapInfo(from, to).label}
                </small>
              </p>
            ))}
          </div>
          <div className="between">
            <p className="meta">仅替换列出的动作。先空载试做，仍痛就停。</p>
            <Button variant="outline" onClick={apply}>
              <ArrowLeftRight />
              一键替换 {brain.swaps.length} 项
            </Button>
          </div>
        </>
      ) : (
        <p className="meta">当前没有可自动替换的动作。如有不适，先暂停该动作。</p>
      )}
      <Science>按主肌、计量单位和关节标签筛选，优先相近路径。未标记风险的动作也可能引起不适。</Science>
    </Card>
  )
}

function SearchPicker({ onClose, onPick }: { onClose: () => void; onPick: Pick }) {
  const { lib, brain } = useApp()
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('')
  const words = query.trim().split(/\s+/).map(normalizeQuery).filter(Boolean)
  const results = lib.exercises.filter((e) => {
    if (muscle && e.muscle !== muscle) return false
    if (!words.length) return true
    const terms = [
      e.name,
      e.en,
      e.id,
      e.muscle,
      e.region,
      ...e.secondary,
      e.kind,
      lib.machine[e.equipment]?.name,
      alternateNames[e.id],
    ]
      .filter(Boolean)
      .map(normalizeQuery)
    return words.every((w) => terms.some((t) => t.includes(w)))
  })
  return (
    <Modal open onClose={onClose} title="临时记录">
      <div className="stack">
        <div className={styles.search}>
          <div>
            <Search size={18} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.currentTarget.value)}
              aria-label="搜索动作"
              placeholder="动作、器械或英文名"
            />
          </div>
          <select aria-label="筛选肌群" value={muscle} onChange={(e) => setMuscle(e.currentTarget.value)}>
            <option value="">全部肌群</option>
            {muscles.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </div>
        <p className="meta">共 {results.length} 个动作。选择后填写记录，原计划保持不变。</p>
        {results.length ? (
          <div className={styles.choices}>
            {results.map((e) => {
              const sore = brain.soreJoints.some((j) => e.caution.includes(j))
              const planned = brain.session.items.some((i) => i.exerciseId === e.id)
              return (
                <button type="button" key={e.id} onClick={() => onPick(e.id)}>
                  <Dumbbell className="muted" size={19} />
                  <span>
                    <strong>{e.name}</strong>
                    <small>
                      {e.muscle} · {e.kind} · 按{loadGuide(e).unit}记{planned && ' · 计划内'}
                    </small>
                  </span>
                  {sore ? <Tag tone="red">先暂停</Tag> : <ChevronRight size={18} />}
                </button>
              )
            })}
          </div>
        ) : (
          <Empty
            action={
              <Button
                onClick={() => {
                  setQuery('')
                  setMuscle('')
                }}
              >
                清除筛选
              </Button>
            }
          >
            没找到匹配动作，试试更短的关键词。
          </Empty>
        )}
      </div>
    </Modal>
  )
}

function Queue({ workout, onPick }: { workout: Workout; onPick: Pick }) {
  const { planned, extra, current } = workout
  function row(s: Slot, i: number) {
    const warm = s.sets.length - s.formal
    return (
      <button
        type="button"
        className={styles.slot}
        key={s.exercise.id}
        aria-pressed={s === current}
        onClick={() => onPick(s.exercise.id)}
      >
        <span className={styles.number}>{s.item ? String(i + 1).padStart(2, '0') : <Plus size={18} />}</span>
        <span>
          <strong>{s.exercise.name}</strong>
          <small>
            {s.sore ? (
              <span className="negative">先暂停 · </span>
            ) : s.original ? (
              <span className="gold">已换 · </span>
            ) : null}
            {s.item ? target(s) : s.sets.length ? '正式 ' + s.formal + ' 组' : '待录入'}
            {warm > 0 && ' · 热身 ' + warm + ' 组'}
          </small>
        </span>
        <span className={styles.badge}>
          {s.complete ? <CircleCheck size={18} aria-label="已完成" className="positive" /> : null}
          {s.item && (
            <span>
              {s.formal}/{s.item.sets}
            </span>
          )}
          {!s.item && <ChevronRight size={17} />}
        </span>
      </button>
    )
  }
  return (
    <div className={styles.queue}>
      {planned.map(row)}
      {extra.length > 0 && (
        <>
          <h3>计划外记录</h3>
          {extra.map(row)}
        </>
      )}
      {!planned.length && !extra.length && <p className="meta">当天还没有动作记录。</p>}
    </div>
  )
}

export function ActionIndex({ workout, onPick }: { workout: Workout; onPick: Pick }) {
  const { brain } = useApp()
  const [panel, setPanel] = useState<'search' | 'list'>()
  const { list, at } = workout
  function select(id: string) {
    setPanel(undefined)
    onPick(id)
  }
  const add = (
    <Button variant="outline" onClick={() => setPanel('search')}>
      <Plus size={18} />
      {brain.pause ? '补录动作' : '临时记录'}
    </Button>
  )
  if (!list.length)
    return (
      <Card className={styles.rest}>
        <div>
          <h2>{brain.pause ? '休息与恢复' : '今天留给恢复'}</h2>
          <p className="muted">可以核对恢复记录，或补记当天已经完成的动作。</p>
        </div>
        <div className="row">
          <Button onClick={() => navigate('recovery')}>
            <HeartPulse />
            查看恢复
          </Button>
          {add}
        </div>
        {panel === 'search' && <SearchPicker onClose={() => setPanel(undefined)} onPick={select} />}
      </Card>
    )
  return (
    <div className={styles.index}>
      <Card className={styles.sidebar}>
        <Title icon={<ListOrdered size={19} />} action={add}>
          动作清单
        </Title>
        <Queue workout={workout} onPick={select} />
      </Card>
      <div className={styles.mobile}>
        <Button
          variant="ghost"
          aria-label="上一个动作"
          disabled={at <= 0}
          onClick={() => select(list[at - 1].exercise.id)}
        >
          <ChevronLeft />
        </Button>
        <Button onClick={() => setPanel('list')}>
          <ClipboardList />
          动作 {at + 1}/{list.length}
        </Button>
        {add}
        <Button
          variant="ghost"
          aria-label="下一个动作"
          disabled={at + 1 === list.length}
          onClick={() => select(list[at + 1].exercise.id)}
        >
          <ChevronRight />
        </Button>
      </div>
      {panel === 'list' && (
        <Modal open onClose={() => setPanel(undefined)} title="动作清单">
          <Queue workout={workout} onPick={select} />
        </Modal>
      )}
      {panel === 'search' && <SearchPicker onClose={() => setPanel(undefined)} onPick={select} />}
    </div>
  )
}

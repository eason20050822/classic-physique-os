import { useRef, useState } from 'react'
import { ArrowLeftRight, ArrowUpRight, ChevronRight, Lightbulb, RotateCcw, TriangleAlert } from 'lucide-react'
import { getState, navigate, useApp } from '@/state'
import { swapToday } from '@/state/session'
import { loadGuide } from '@/data/load-guides'
import { prescription } from '@/lib/training'
import { swapInfo } from '@/lib/substitution'
import type { Exercise } from '@/types'
import { Button, Card, Gloss, Modal, Science, Term } from '@/ui'
import { DayHeader, ActionIndex, Safety } from './Session'
import { alternatives, target, workoutFor } from './model'
import type { Effort, Slot } from './model'
import { SetEditor } from './SetEditor'
import { useRestTimer } from './RestTimer'
import { Volume } from './Volume'
import styles from './workout.module.css'

function SwapPicker({
  slot,
  options,
  apply,
  onClose,
}: {
  slot: Slot
  options: Exercise[]
  apply: (to: Exercise) => boolean
  onClose: () => void
}) {
  const { brain } = useApp()
  const [failed, setFailed] = useState(false)
  const current = slot.exercise
  const coach = brain.swaps.find((s) => s.from.id === current.id)
  return (
    <Modal open title="替换当天动作" onClose={onClose}>
      <div className="stack">
        <div>
          <h3>{current.name}</h3>
          <p className="meta">当天已记的组会保留在清单中。换器械后重新选重量，先空载试做，仍痛就停。</p>
        </div>
        <div className={styles.options}>
          {options.map((ex) => {
            const info = swapInfo(current, ex)
            const undo = slot.original?.id === ex.id
            return (
              <button
                type="button"
                key={ex.id}
                onClick={() => {
                  if (!apply(ex)) setFailed(true)
                }}
              >
                <span>
                  <strong>
                    {undo ? '恢复原动作 · ' : coach?.to.id === ex.id ? '教练建议 · ' : ''}
                    {ex.name}
                  </strong>
                  <small>
                    {ex.kind} · {info.label}
                    {!info.samePattern && !info.label.includes('路径') ? ' · 路径变化' : ''}
                    {!info.sameUnit ? ' · ' + loadGuide(current).unit + ' → ' + loadGuide(ex).unit : ''}
                  </small>
                </span>
                {undo ? <RotateCcw size={18} /> : <ChevronRight size={18} />}
              </button>
            )
          })}
        </div>
        {failed && (
          <p role="alert" className="negative">
            替换未能保存，请核对当天计划与关节状态。
          </p>
        )}
        <Science label="替换时看什么">
          <Gloss>{current.adaptation}</Gloss>
        </Science>
      </div>
    </Modal>
  )
}

function Movement({ slot, next, onSelect }: { slot: Slot; next?: Slot; onSelect: (id: string) => void }) {
  const { brain, profile, date, lib } = useApp()
  const { exercise, item, original } = slot
  const guide = loadGuide(exercise)
  const choices = alternatives(slot, brain, lib)
  const [open, setOpen] = useState(false)
  const rx = item && !brain.pause ? prescription(item, profile, date, lib, brain) : undefined
  const active = !brain.pause && brain.dayType !== '休息'
  const undo = choices.find((x) => x.id === original?.id)

  function swap(to: Exercise) {
    if (swapToday([{ from: exercise.id, to: to.id }])) {
      setOpen(false)
      onSelect(to.id)
      return true
    }
    return false
  }
  return (
    <>
      <header className={styles.header}>
        <div>
          <h2>
            <button
              type="button"
              aria-label={'查看' + exercise.name + '动作详情'}
              onClick={() => navigate('exercises', exercise.id)}
            >
              {exercise.name}
              <ArrowUpRight size={19} />
            </button>
          </h2>
          <p className="meta">
            <span>{exercise.muscle}</span> · {target(slot)}
            {item && (
              <>
                {' '}
                · <Term>RIR</Term> {item.rir} · 休 {item.rest} 秒
              </>
            )}
          </p>
        </div>
        {choices.length > 0 && (
          <Button variant="outline" onClick={() => setOpen(true)}>
            <ArrowLeftRight />
            替换动作
          </Button>
        )}
      </header>
      {original && (
        <div className={styles.replaced}>
          <p>原动作 · {original.name}</p>
          {undo ? (
            <Button variant="ghost" onClick={() => swap(undo)}>
              <RotateCcw />
              撤回替换
            </Button>
          ) : (
            <span>当前暂不可恢复原动作</span>
          )}
        </div>
      )}
      {active && item && !choices.length && (
        <div className={styles.noSwap}>
          <TriangleAlert size={17} />
          <p>没有匹配的替代动作。{slot.sore ? '先暂停这一项。' : '器械被占或感到不适时，先跳过此项。'}</p>
          {next && (
            <Button variant="ghost" onClick={() => onSelect(next.exercise.id)}>
              跳过此项
              <ChevronRight />
            </Button>
          )}
        </div>
      )}
      {active && !item && slot.sore && (
        <p className="negative">这个动作涉及不适部位，请先暂停。下方仅供补录。</p>
      )}
      <div className={styles.guide + ' tone-' + (rx?.tone ?? 'muted')}>
        {rx ? (
          <p>
            <strong>
              <Lightbulb size={17} />
              {rx.title}
            </strong>
            <Gloss>{rx.simple}</Gloss>
          </p>
        ) : (
          <p>
            <Gloss>{guide.note}</Gloss>
          </p>
        )}
        <Science label={rx ? '专业依据与记录方式' : '记录方式与力量估算'}>
          {rx && (
            <>
              <p>
                <Gloss>{rx.science}</Gloss>
              </p>
              <p>
                <Gloss>{guide.note}</Gloss>
              </p>
            </>
          )}
          {guide.estimate ? (
            <p>
              仅用正重量、<Term>RIR</Term> ≤ 4 且次数加余力不超过 12 的正式组估算 <Term>e1RM</Term>
              。仅比较同一动作、同一器械的趋势。
            </p>
          ) : (
            <p>
              这项动作不估算 <Term>e1RM</Term>，请对照同样条件下的
              {guide.unit === '秒' ? '保持时间' : guide.unit === '米' ? '行走距离' : '次数与余力'}。
            </p>
          )}
        </Science>
      </div>
      {open && choices.length > 0 && (
        <SwapPicker slot={slot} options={choices} apply={swap} onClose={() => setOpen(false)} />
      )}
    </>
  )
}

function Recorder() {
  const { brain, lib, day, param } = useApp()
  const [selection, setSelection] = useState(
    () => workoutFor(brain, lib, day.sets, param).current?.exercise.id ?? '',
  )
  const [mode, setMode] = useState<Effort>('RIR')
  const [automatic, setAutomatic] = useState(true)
  const { start, bar } = useRestTimer()
  const area = useRef<HTMLDivElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const workout = workoutFor(brain, lib, day.sets, selection)
  const { current, next } = workout
  function select(id: string) {
    setSelection(id)
    requestAnimationFrame(() => {
      const node = area.current
      if (!node) return
      const top = node.getBoundingClientRect().top
      if (top < 0 || top > window.innerHeight * 0.42 || window.matchMedia('(max-width: 760px)').matches)
        node.scrollIntoView({ block: 'start' })
    })
  }
  function selectDay() {
    const updated = getState()
    const log = workoutFor(updated.brain, updated.lib, updated.day.sets, '')
    setSelection(log.current?.exercise.id ?? '')
  }

  return (
    <div className={'stack ' + styles.page}>
      <Safety current={current} onPick={select} />
      <DayHeader
        workout={workout}
        onChange={selectDay}
        onJump={() => {
          form.current?.focus({ preventScroll: true })
          form.current?.scrollIntoView({ block: 'center' })
        }}
      />
      <div ref={area} className={current ? styles.layout : undefined}>
        <ActionIndex workout={workout} onPick={select} />
        {current && (
          <Card className={styles.logger}>
            <Movement key={current.exercise.id} slot={current} next={next} onSelect={select} />
            <SetEditor
              key={current.exercise.id + JSON.stringify(current.item)}
              form={form}
              slot={current}
              next={next}
              onSelect={select}
              mode={mode}
              setMode={setMode}
              automatic={automatic}
              setAutomatic={setAutomatic}
              start={start}
            />
          </Card>
        )}
      </div>
      <Volume />
      {bar}
    </div>
  )
}

export default function WorkoutPage() {
  const { date, mode, param } = useApp()
  return <Recorder key={mode + '/' + date + '/' + param} />
}

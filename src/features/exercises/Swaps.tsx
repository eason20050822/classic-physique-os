import { useState } from 'react'
import { ArrowLeftRight, ArrowRight, ChevronRight, HeartPulse, RotateCcw } from 'lucide-react'
import { navigate, useApp } from '@/state'
import { applyCoachSwaps, swapToday } from '@/state/session'
import type { Exercise } from '@/types'
import { Button, Card, Gloss, Modal, Title } from '@/ui'
import { differences } from './replacement'
import type { Replacements } from './replacement'
import s from './Detail.module.css'

function apply(from: Exercise, to: Exercise) {
  if (swapToday([{ from: from.id, to: to.id }])) navigate('exercises', to.id)
}

export function RestoredPlan({ change }: { change: NonNullable<Replacements['change']> }) {
  const { current, original, canUndo } = change
  return (
    <div className={s.restore}>
      <div>
        <p>
          今日已用「{current.name}」替换「{original.name}」
        </p>
        <small>{differences(original, current)}</small>
      </div>
      {canUndo ? (
        <Button variant="outline" onClick={() => apply(current, original)}>
          <RotateCcw />
          撤回替换
        </Button>
      ) : (
        <small>按当前计划和恢复状态，暂不可恢复原动作。</small>
      )}
    </div>
  )
}

export function Swaps({ exercise, options }: { exercise: Exercise; options: Replacements }) {
  const { brain } = useApp()
  const { item, active, available, rows, hidden } = options
  return (
    <Card className={s.swaps}>
      <Title icon={<ArrowLeftRight size={20} />}>替代动作</Title>
      <p>
        <Gloss>{exercise.adaptation}</Gloss>
      </p>
      <div className={s.note}>
        {brain.pause
          ? '今日暂停训练，已停用替换。'
          : !active
            ? '今天是休息日，可查阅动作，暂不替换。'
            : !item
              ? '仅可替换今天计划内的动作。可点选下方动作查看详情。'
              : !available
                ? '没有可用的替代动作，器械被占或有不适时，先暂停这一项。'
                : '只改今天的安排，已记的组保留。换器械先空载或轻载试做，仍痛就停。'}
        {hidden > 0 && (
          <p className="gold">
            已按{brain.soreJoints.join('、')}的不适记录过滤 {hidden} 项。
          </p>
        )}
      </div>
      {rows.map(({ to, label, canSwap, coach, inPlan, undo }) => (
        <div className={s.option} key={to.id}>
          <button type="button" onClick={() => navigate('exercises', to.id)}>
            <span>
              <strong>
                {coach && <span className="gold">教练建议 · </span>}
                {to.name}
              </strong>
              <small>
                {to.kind} · {to.curve}
              </small>
              <small>{label}</small>
            </span>
            <ChevronRight size={16} />
          </button>
          {canSwap && !undo ? (
            <Button variant="outline" aria-label={'替换为' + to.name} onClick={() => apply(exercise, to)}>
              替换
            </Button>
          ) : inPlan ? (
            <small>计划内</small>
          ) : undo ? (
            <small>原动作</small>
          ) : null}
        </div>
      ))}
      {!rows.length && <p className={s.noSwap}>没有匹配的平替，先暂停该动作。</p>}
    </Card>
  )
}

export function CoachSwaps() {
  const { brain } = useApp()
  const [open, setOpen] = useState(false)
  if (brain.pause || !brain.swaps.length || brain.dayType === '休息') return null
  return (
    <>
      <button type="button" className={s.coach} onClick={() => setOpen(true)}>
        <HeartPulse size={18} />
        <span>
          {brain.soreJoints.join('、')}有不适，查看 {brain.swaps.length} 项替换建议
        </span>
        <ChevronRight size={16} />
      </button>
      <Modal open={open} title="调整今日动作" onClose={() => setOpen(false)}>
        <div className="stack">
          <p>先跳过会痛的动作。以下替换只影响今天的计划，保留已完成的记录。先空载试做，仍痛就停。</p>
          {brain.swaps.map(({ from, to, joints }) => (
            <div key={from.id}>
              <p className="row">
                {from.name}
                <ArrowRight size={15} className="gold" />
                <strong>{to.name}</strong>
              </p>
              <p className="meta">
                {joints.join('、')} · {differences(from, to)}
              </p>
            </div>
          ))}
          <Button
            variant="gold"
            onClick={() => {
              if (applyCoachSwaps()) setOpen(false)
            }}
          >
            <ArrowLeftRight />
            一键替换 {brain.swaps.length} 项
          </Button>
        </div>
      </Modal>
    </>
  )
}

import { useState } from 'react'
import { Copy, History, Pencil, Trash2 } from 'lucide-react'
import { loadGuide } from '@/data/load-guides'
import type { TrainingSet, Exercise } from '@/types'
import { Button, Modal, Term } from '@/ui'
import { effortValue, maxEstimate } from './model'
import type { Effort } from './model'
import styles from './SetLog.module.css'

type SetAction = (set: TrainingSet) => void
type HistoryDay = { date: string; sets: TrainingSet[] }
type WithExercise = { exercise: Exercise; mode: Effort }

function SetList({
  exercise,
  mode,
  sets,
  edit,
  remove,
  copy,
  editing,
}: WithExercise & {
  sets: TrainingSet[]
  edit?: SetAction
  remove?: SetAction
  copy?: SetAction
  editing?: string
}) {
  const { unit } = loadGuide(exercise)
  let formal = 0
  let warm = 0
  const rows = sets.map((set) => ({
    set,
    label: set.warmup ? '热身 ' + ++warm : '第 ' + ++formal + ' 组',
  }))
  return (
    <ul className={styles.rows}>
      {rows.map(({ set, label }) => {
        const rm = maxEstimate(exercise, [set])
        return (
          <li key={set.id} data-active={editing === set.id}>
            <span className={set.warmup ? 'muted' : 'gold'}>{label}</span>
            <div>
              <strong>
                {set.kg} kg × {set.reps} {unit}
              </strong>
              <p className="meta">
                {mode} {effortValue(mode, set.rir)} · 休 {set.rest} 秒
                {rm !== undefined && ' · e1RM ' + rm + ' kg'}
              </p>
            </div>
            <div className={styles.rowActions}>
              {edit && (
                <Button variant="ghost" aria-label={'修改' + label} onClick={() => edit(set)}>
                  <Pencil />
                </Button>
              )}
              {remove && (
                <Button variant="ghost" aria-label={'删除' + label} onClick={() => remove(set)}>
                  <Trash2 />
                </Button>
              )}
              {copy && (
                <Button variant="ghost" aria-label={'复用' + label} onClick={() => copy(set)}>
                  <Copy />
                </Button>
              )}
            </div>
            {set.note && (
              <p className={styles.note} data-no-terms="">
                {set.note}
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function HistoryCompare({
  exercise,
  history,
  mode,
  copy,
  index,
}: WithExercise & {
  history: HistoryDay[]
  copy: SetAction
  index: number
}) {
  const [open, setOpen] = useState(false)
  const [visible, setVisible] = useState(12)
  const [last] = history
  if (!last) return <p className="meta">还没有更早的同动作正式组。</p>
  const primary = Math.min(index, last.sets.length - 1)
  const reference = last.sets[primary]
  const { unit } = loadGuide(exercise)
  const best = maxEstimate(exercise, last.sets)
  const title = '上次 ' + last.date.slice(5).replace('-', '/') + ' · 第 ' + (primary + 1) + ' 组'
  return (
    <>
      <div className={styles.last}>
        <div>
          <span className="meta">{title}</span>
          <strong>
            {reference.kg} kg × {reference.reps} {unit}
          </strong>
          <span className="meta">
            {mode} {effortValue(mode, reference.rir)}
          </span>
          {best !== undefined && (
            <span className="meta">
              上次最佳 <Term>e1RM</Term> {best} kg
            </span>
          )}
        </div>
        <Button variant="ghost" onClick={() => setOpen(true)} aria-label="查看历史记录">
          <History />
          历史
        </Button>
      </div>
      {open && (
        <Modal open title="同动作历史" onClose={() => setOpen(false)}>
          <div className="stack">
            <div>
              <h3>{exercise.name}</h3>
              <p className="meta">共 {history.length} 次训练，仅列出此前的正式组。点复制可填入当前表单。</p>
            </div>
            <div className={styles.history}>
              {history.slice(0, visible).map(({ date, sets }, i) => (
                <details key={date} open={i === 0}>
                  <summary>
                    {date} · {sets.length} 组
                  </summary>
                  <SetList
                    exercise={exercise}
                    mode={mode}
                    sets={sets}
                    copy={(s) => {
                      setOpen(false)
                      copy(s)
                    }}
                  />
                </details>
              ))}
            </div>
            {visible < history.length && (
              <Button onClick={() => setVisible((n) => n + 12)}>显示更早的训练</Button>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}

export function TodayLog({
  exercise,
  mode,
  sets,
  editing,
  edit,
  remove,
}: WithExercise & {
  sets: TrainingSet[]
  editing?: string
  edit: SetAction
  remove: SetAction
}) {
  const [confirm, setConfirm] = useState<string>()
  const removing = sets.find((s) => s.id === confirm)
  if (!sets.length) return null
  const best = maxEstimate(exercise, sets)
  return (
    <div className={styles.log}>
      <div className="between">
        <h3>
          本次记录 <span className="muted">· {sets.length} 组</span>
        </h3>
        {best !== undefined && (
          <span className="meta">
            本次最佳 <Term>e1RM</Term> {best} kg
          </span>
        )}
      </div>
      <SetList
        exercise={exercise}
        mode={mode}
        sets={sets}
        editing={editing}
        edit={edit}
        remove={(s) => setConfirm(s.id)}
      />
      {removing && (
        <Modal open title="删除这组记录？" onClose={() => setConfirm(undefined)}>
          <div className="stack">
            <div>
              <h3>{exercise.name}</h3>
              <p>
                {removing.warmup ? '热身组' : '正式组'} · {removing.kg} kg × {removing.reps}{' '}
                {loadGuide(exercise).unit} · {mode} {effortValue(mode, removing.rir)}
              </p>
              {removing.note && <p className="meta">{removing.note}</p>}
            </div>
            <p className="muted">删除后无法撤销，计划进度和训练量会重新计算。</p>
            <div className={styles.confirm}>
              <Button onClick={() => setConfirm(undefined)}>取消</Button>
              <Button
                variant="danger"
                onClick={() => {
                  remove(removing)
                  setConfirm(undefined)
                }}
              >
                <Trash2 />
                确认删除
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

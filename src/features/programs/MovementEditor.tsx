import { useState } from 'react'
import { ArrowLeft, Check, ChevronRight, Dumbbell, Plus, Search } from 'lucide-react'
import { loadGuide } from '@/data/load-guides'
import { swapInfo } from '@/lib/substitution'
import { useApp } from '@/state'
import { muscles } from '@/types'
import type { Exercise, PlanItem, Session } from '@/types'
import { Button, Empty, Field, Gloss, Modal, Science, Term } from '@/ui'
import { findExercises, initialItem, maxItems, readItem } from './model'
import type { Targets } from './model'
import styles from './editor.module.css'
import shared from './programs.module.css'

export type ItemRequest = { type: 'add' } | { type: 'replace' | 'targets'; index: number }
type ItemProps = {
  request: ItemRequest
  session: Session
  onCommit: (item: PlanItem) => void
  onClose: () => void
}

function TargetsForm({
  request,
  session,
  selected,
  onSave,
  onBack,
}: Pick<ItemProps, 'session' | 'request'> & {
  selected: Exercise
  onSave: (item: PlanItem, again: boolean) => void
  onBack: () => void
}) {
  const { lib } = useApp()
  const old = request.type === 'add' ? undefined : session.items[request.index]
  const from = old && lib.exercise[old.exerciseId]
  const guide = loadGuide(selected)
  const [values, setValues] = useState<Targets>(() => {
    const item = initialItem(selected, lib, old)
    return {
      sets: String(item.sets),
      minReps: String(item.minReps),
      maxReps: String(item.maxReps),
      rir: String(item.rir),
      rest: String(item.rest),
    }
  })
  const [submitted, setSubmitted] = useState(false)
  const result = readItem(selected, values)
  const unit = guide.unit
  const adding = request.type === 'add'
  const replacing = request.type === 'replace'
  const duplicate = session.items.some(
    (item, index) => item.exerciseId === selected.id && (request.type === 'add' || request.index !== index),
  )
  function save(again: boolean) {
    setSubmitted(true)
    if (result.item && !duplicate) onSave(result.item, again)
  }
  function field(key: keyof Targets, label: string, min: number, max: number) {
    return (
      <Field label={label}>
        <input
          type="number"
          name={key}
          value={values[key]}
          min={min}
          max={max}
          step={key === 'rir' ? 'any' : 1}
          inputMode={key === 'rir' ? 'decimal' : 'numeric'}
          aria-invalid={submitted && result.field === key}
          placeholder={min + '–' + max}
          onChange={(e) => setValues({ ...values, [key]: e.currentTarget.value })}
          required
        />
      </Field>
    )
  }
  return (
    <form
      className="stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        save(false)
      }}
    >
      <div>
        <h3>{selected.name}</h3>
        <p className="meta">
          {selected.muscle} · {selected.kind} · {guide.loadLabel} · 按{unit}计
        </p>
        {replacing && from && (
          <p className={styles.swapHint}>
            替换“{from.name}” · {swapInfo(from, selected).label}
            {!swapInfo(from, selected).sameUnit && '。计量单位变化，已重设范围，请核对组数和余力。'}
          </p>
        )}
      </div>
      <div className={styles.targetBlock}>
        <div className={styles.targetRange}>
          {field('sets', '组数', 1, 12)}
          {field('minReps', '最少（' + unit + '）', 1, 100)}
          {field('maxReps', '最多（' + unit + '）', 1, 100)}
        </div>
        <p className="meta">
          每组目标为 1–100 {unit}。固定{unit === '秒' ? '时长' : unit === '米' ? '距离' : '次数'}
          时，上下限填相同的数值。
        </p>
      </div>
      <div className={styles.targetBlock}>
        <div className={styles.targetRest}>
          {field('rir', '余力（RIR）', 0, 10)}
          {field('rest', '组间休息（秒）', 10, 900)}
        </div>
        <p className="meta">
          <Term>RIR</Term> 取 0–10，组间休息 10–900 秒。
        </p>
      </div>
      <div>
        <p>
          <Gloss>{guide.note}</Gloss>
        </p>
        <Science label="动作要点">
          <Gloss>{selected.simple}</Gloss>
        </Science>
      </div>
      {submitted && result.error && (
        <p className="negative" role="alert">
          {result.error}
        </p>
      )}
      {duplicate && (
        <p className="negative" role="alert">
          这一天已有这个动作，请选择其他动作。
        </p>
      )}
      <div className={styles.targetActions}>
        <Button variant="ghost" onClick={onBack}>
          {request.type === 'targets' ? (
            '取消'
          ) : (
            <>
              <ArrowLeft />
              重选
            </>
          )}
        </Button>
        {adding && session.items.length + 1 < maxItems && (
          <Button onClick={() => save(true)} disabled={duplicate}>
            添加并继续
          </Button>
        )}
        <Button variant="gold" type="submit" disabled={duplicate}>
          <Check />
          {adding ? '添加动作' : replacing ? '确认替换' : '保存目标'}
        </Button>
      </div>
    </form>
  )
}

export function MovementEditor({ request, session, onCommit, onClose }: ItemProps) {
  const { lib } = useApp()
  const source = request.type === 'add' ? undefined : lib.exercise[session.items[request.index].exerciseId]
  const [selected, setSelected] = useState(request.type === 'targets' ? source : undefined)
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('')
  const [last, setLast] = useState('')

  function commit(item: PlanItem, again: boolean) {
    onCommit(item)
    if (!again) return onClose()
    setLast(lib.exercise[item.exerciseId].name)
    setSelected(undefined)
    setQuery('')
  }
  if (selected)
    return (
      <Modal
        open
        key="targets"
        title={request.type === 'replace' ? '核对替换目标' : '设置动作目标'}
        onClose={onClose}
      >
        <TargetsForm
          request={request}
          session={session}
          selected={selected}
          onSave={commit}
          onBack={() => (request.type === 'targets' ? onClose() : setSelected(undefined))}
        />
      </Modal>
    )
  const results = findExercises(lib, query, muscle)
  const used = new Set(session.items.map((item) => item.exerciseId))
  if (source) {
    const priority = (ex: Exercise) =>
      source.alternatives.includes(ex.id) ? 0 : source.muscle === ex.muscle ? 1 : 2
    results.sort((a, b) => priority(a) - priority(b))
  }
  return (
    <Modal key="choices" open title={source ? '替换动作' : '添加动作'} onClose={onClose}>
      <div className="stack">
        <div className={styles.searchBar}>
          <div className={shared.search}>
            <Search size={17} />
            <input
              type="search"
              aria-label="搜索动作"
              value={query}
              placeholder="动作、器械或英文名"
              onChange={(e) => setQuery(e.currentTarget.value)}
            />
          </div>
          <select value={muscle} onChange={(e) => setMuscle(e.currentTarget.value)} aria-label="筛选肌群">
            <option value="">全部肌群</option>
            {muscles.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </div>
        <div>
          {source && <p className="meta">替换“{source.name}”，优先显示相关动作。</p>}
          {last && (
            <p role="status" className="positive">
              已添加“{last}”
            </p>
          )}
          <p className="meta">
            找到 {results.length} 项 · 当天已有 {used.size}/{maxItems} 个动作
          </p>
        </div>
        {results.length ? (
          <div className={styles.matches} key={query + '/' + muscle}>
            {results.map((ex) => {
              const taken = used.has(ex.id)
              const guide = loadGuide(ex)
              return (
                <button key={ex.id} type="button" disabled={taken} onClick={() => setSelected(ex)}>
                  <Dumbbell size={18} />
                  <span>
                    <strong>{ex.name}</strong>
                    <small>
                      {ex.muscle} · {ex.kind} · 按{guide.unit}计
                      {source && !taken && ' · ' + swapInfo(source, ex).label}
                    </small>
                  </span>
                  {taken ? (
                    <small>{source?.id === ex.id ? '原动作' : '已添加'}</small>
                  ) : source ? (
                    <ChevronRight size={18} />
                  ) : (
                    <Plus size={18} />
                  )}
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
            没找到动作，试试更短的名称或其他肌群。
          </Empty>
        )}
        {last && (
          <Button onClick={onClose} variant="gold">
            完成添加
          </Button>
        )}
      </div>
    </Modal>
  )
}

import { useId, useMemo, useRef, useState } from 'react'
import type { FormEvent, RefObject } from 'react'
import { Check, ChevronRight, Copy, Minus, NotebookPen, Plus, Timer, X } from 'lucide-react'
import { Button, Field, Segments, Term } from '@/ui'
import { editDay, notify, useApp } from '@/state'
import { loadGuide } from '@/data/load-guides'
import { previousSets } from '@/lib/training'
import { uid } from '@/lib/time'
import type { TrainingSet } from '@/types'
import type { Effort, Slot } from './model'
import { effortValue, maxEstimate } from './model'
import { adjust, controlsFor, copySet, initialDraft, readSet, validValue } from './sets'
import type { Control, Draft, NumberKey } from './sets'
import { HistoryCompare, TodayLog } from './SetLog'
import styles from './SetEditor.module.css'

type EditorProps = {
  form: RefObject<HTMLFormElement | null>
  slot: Slot
  next?: Slot
  onSelect: (id: string) => void
  mode: Effort
  setMode: (mode: Effort) => void
  automatic: boolean
  setAutomatic: (value: boolean) => void
  start: (set: TrainingSet, automatic: boolean) => void
}

function Stepper({
  control,
  value,
  onChange,
  invalid,
}: {
  control: Control
  value: string
  onChange: (s: string) => void
  invalid: boolean
}) {
  const id = useId()
  const { field, label, unit, min, max, step, integer } = control
  const n = Number(value)
  return (
    <div className={styles.control}>
      <label htmlFor={id}>
        {label} <span>{unit}</span>
      </label>
      <div className={styles.stepper} data-invalid={invalid}>
        <button
          type="button"
          disabled={value !== '' && n <= min}
          aria-label={label + '减少 ' + step + ' ' + unit}
          onClick={() => onChange(adjust(value, control, -1))}
        >
          <Minus size={18} />
        </button>
        <input
          id={id}
          name={field}
          type="number"
          inputMode={integer ? 'numeric' : 'decimal'}
          placeholder="—"
          value={value}
          min={min}
          max={max}
          step={integer ? 1 : 'any'}
          aria-invalid={invalid}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => onChange(e.currentTarget.value)}
        />
        <button
          type="button"
          disabled={value !== '' && n >= max}
          aria-label={label + '增加 ' + step + ' ' + unit}
          onClick={() => onChange(adjust(value, control, 1))}
        >
          <Plus size={18} />
        </button>
      </div>
    </div>
  )
}

export function SetEditor({
  form,
  slot,
  next,
  onSelect,
  mode,
  setMode,
  automatic,
  setAutomatic,
  start,
}: EditorProps) {
  const { profile, day, date, brain } = useApp()
  const { exercise, sets, formal, complete } = slot
  const guide = loadGuide(exercise)
  const history = useMemo(() => previousSets(profile, date, exercise.id), [profile, date, exercise.id])
  const previous = history[0]?.sets[0]
  const last = sets.at(-1)
  const [editId, setEditId] = useState<string>()
  const editing = sets.find((s) => s.id === editId)
  const [noteOpen, setNoteOpen] = useState(false)
  const [error, setError] = useState<{ message: string; field?: NumberKey }>()
  const [draft, setDraft] = useState<{ source: string; value: Draft }>()
  const submitRow = useRef<HTMLDivElement>(null)
  // Recompute the defaults after an external change to this set, while preserving
  // unsaved typing if a quick log updates another field of the same day.
  const source = JSON.stringify(editing ?? last ?? previous ?? null)
  const values =
    draft?.source === source
      ? draft.value
      : editing
        ? copySet(editing, mode)
        : initialDraft(slot, previous, mode)
  const controls = controlsFor(slot, mode)
  const invalid = controls.find((c) => !validValue(values[c.field], c))
  const estimate = invalid ? undefined : maxEstimate(exercise, [readSet(values, mode, '', exercise.id)])
  const retrospective = brain.pause || brain.dayType === '休息' || slot.sore
  const timed = !editing && !retrospective && automatic && Number(values.rest) > 0
  const compareIndex = editing && !editing.warmup ? sets.filter((s) => !s.warmup).indexOf(editing) : formal

  function update(patch: Partial<Draft>) {
    setError(undefined)
    setDraft({ source, value: { ...values, ...patch } })
  }
  function switchMode(to: Effort) {
    if (to === mode) return
    const effort = values.effort
    if (effort.trim() && Number.isFinite(Number(effort)))
      update({ effort: String(effortValue('RPE', Number(effort))) })
    setMode(to)
  }
  function reset() {
    setError(undefined)
    setEditId(undefined)
    setDraft(undefined)
    setNoteOpen(false)
  }
  function edit(set: TrainingSet) {
    setEditId(set.id)
    setDraft(undefined)
    setError(undefined)
    setNoteOpen(!!set.note)
    form.current?.focus({ preventScroll: true })
    form.current?.scrollIntoView({ block: 'start' })
  }
  function reuse(set: TrainingSet) {
    update(copySet(set, mode))
    setNoteOpen(!!set.note)
    notify('已填入这组数值，核对后再保存。', 'blue')
  }

  function remove(set: TrainingSet) {
    if (
      editDay((d) => {
        d.sets = d.sets.filter((s) => s.id !== set.id)
      })
    ) {
      if (set.id === editId) reset()
      notify('已删除这组记录。')
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (invalid) {
      setError({
        field: invalid.field,
        message:
          invalid.label +
          '请填 ' +
          invalid.min +
          ' 至 ' +
          invalid.max +
          ' ' +
          invalid.unit +
          (invalid.integer ? '，仅限整数。' : '。'),
      })
      const input = event.currentTarget.elements.namedItem(invalid.field)
      if (input instanceof HTMLInputElement) input.focus()
      return
    }
    if (!editing && day.sets.length >= 400) {
      setError({ message: '当天已记录 400 组，请先核对已有记录。' })
      return
    }
    const set = readSet(values, mode, editing?.id ?? uid(), exercise.id)
    const success = editDay((d) => {
      if (editing) {
        const at = d.sets.findIndex((s) => s.id === editing.id)
        if (at < 0) throw new Error('这组记录已变动，请重新选择。')
        d.sets[at] = set
      } else d.sets.push(set)
    })
    if (!success) return
    reset()
    if (!editing && !retrospective) start(set, automatic)
    if (timed) {
      // The timer is also the confirmation. Keep the next input above its controls.
      requestAnimationFrame(() => submitRow.current?.scrollIntoView({ block: 'nearest' }))
    } else {
      const saved = set.warmup ? '热身组已记录。' : '已记录第 ' + (formal + 1) + ' 组。'
      notify(editing ? '已经更新这组记录。' : saved)
    }
  }

  const action = editing
    ? '保存修改'
    : retrospective
      ? '补录已完成组'
      : values.warmup
        ? '记录热身组'
        : complete
          ? '补记正式组'
          : '记录第 ' + (formal + 1) + ' 组'
  const effort = Number(values.effort)
  const converted = effortValue('RPE', effort)
  const rir = effortValue(mode, effort)
  const why = values.warmup
    ? '热身组不计入正式组和周容量'
    : effort >= 0 && values.effort !== '' && effort <= 10
      ? rir > 4
        ? '余力超过 4，不计入周容量'
        : guide.unit === '次'
          ? '约留 ' + rir + ' 次余力'
          : '约相当于 ' + (mode === 'RIR' ? 'RPE ' : 'RIR ') + converted
      : ''
  return (
    <>
      <HistoryCompare exercise={exercise} history={history} mode={mode} copy={reuse} index={compareIndex} />
      <form
        ref={form}
        tabIndex={-1}
        className={styles.form}
        onSubmit={submit}
        noValidate
        aria-label={exercise.name + '组次记录'}
      >
        {editing && (
          <div className={styles.editing}>
            <span>
              正在修改{editing.warmup ? '热身组' : '第 ' + (compareIndex + 1) + ' 组'} · {editing.kg} kg ×{' '}
              {editing.reps} {guide.unit}
            </span>
            <Button variant="ghost" onClick={reset}>
              <X />
              取消
            </Button>
          </div>
        )}
        <div className={styles.switches}>
          <Segments
            label="训练组类型"
            value={values.warmup ? 'warmup' : 'formal'}
            items={[
              { value: 'formal', label: '正式组' },
              { value: 'warmup', label: '热身组' },
            ]}
            onChange={(v) => update({ warmup: v === 'warmup' })}
          />
          <Segments
            label="余力标尺"
            value={mode}
            items={[
              { value: 'RIR', label: 'RIR' },
              { value: 'RPE', label: 'RPE' },
            ]}
            onChange={switchMode}
          />
        </div>
        <div className={styles.fields}>
          {controls.map((c) => (
            <Stepper
              key={c.field}
              control={c}
              value={values[c.field]}
              invalid={error?.field === c.field}
              onChange={(s) => update({ [c.field]: s })}
            />
          ))}
        </div>
        <div className={styles.hints}>
          {why && <span>{why}</span>}
          {guide.estimate && !values.warmup && (
            <span>
              本组 <Term>e1RM</Term> {estimate === undefined ? '—' : estimate + ' kg'}
            </span>
          )}
        </div>
        {error && (
          <p role="alert" className="negative">
            {error.message}
          </p>
        )}
        <div className={styles.tools}>
          {(last || previous) && (
            <Button
              variant="ghost"
              onClick={() => {
                const ref = last ?? previous
                if (ref) reuse(ref)
              }}
            >
              <Copy />
              {last ? '复用上一组' : '复用上次首组'}
            </Button>
          )}
          <Button variant="ghost" aria-expanded={noteOpen} onClick={() => setNoteOpen(!noteOpen)}>
            <NotebookPen />
            {noteOpen ? '收起备注' : values.note ? '已备注' : '备注'}
          </Button>
          {!editing && !retrospective && (
            <label>
              <input
                type="checkbox"
                checked={automatic}
                onChange={(e) => setAutomatic(e.currentTarget.checked)}
              />
              自动计时
            </label>
          )}
        </div>
        {noteOpen && (
          <Field label={'本组备注 · ' + values.note.length + '/180'}>
            <textarea
              rows={2}
              maxLength={180}
              value={values.note}
              placeholder="座椅档位、动作感受…"
              onChange={(e) => update({ note: e.currentTarget.value })}
            />
          </Field>
        )}
        <div ref={submitRow} className={styles.submit}>
          <Button type="submit" variant={complete && next && !editing ? 'outline' : 'gold'}>
            <Check />
            {action}
            {timed && !invalid && (
              <span>
                <Timer />
                {values.rest} 秒
              </span>
            )}
          </Button>
          {complete && next && !editing && !retrospective && (
            <Button variant="gold" onClick={() => onSelect(next.exercise.id)}>
              下个动作
              <ChevronRight />
            </Button>
          )}
        </div>
      </form>
      <TodayLog
        exercise={exercise}
        mode={mode}
        sets={sets}
        editing={editing?.id}
        edit={edit}
        remove={remove}
      />
    </>
  )
}

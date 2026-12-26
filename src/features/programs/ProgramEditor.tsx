import { useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  Moon,
  Pencil,
  Plus,
  Save,
  Trash2,
} from 'lucide-react'
import { editProfile, notify, useApp } from '@/state'
import { dayTypes } from '@/types'
import type { PlanItem, Program, Session } from '@/types'
import { Button, Field, Modal } from '@/ui'
import {
  duplicatePlan,
  editableIndex,
  maxDays,
  maxItems,
  maxPrograms,
  newSession,
  readPlan,
  reorder,
  setsFor,
  splitFor,
  targetFor,
} from './model'
import { Confirm, DayStrip } from './Shared'
import type { Confirmation } from './Shared'
import { MovementEditor } from './MovementEditor'
import type { ItemRequest } from './MovementEditor'
import styles from './editor.module.css'

export type EditorMode = { type: 'new' | 'edit' | 'copy'; seed: Program }
type EditorProps = { editor: EditorMode; onClose: () => void; onSaved: (plan: Program) => void }

export function ProgramEditor({ editor, onClose, onSaved }: EditorProps) {
  const { profile, lib } = useApp()
  const [draft, setDraft] = useState(editor.seed)
  const [index, setIndex] = useState(0)
  const [item, setItem] = useState<ItemRequest>()
  const [confirm, setConfirm] = useState<Confirmation>()
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const planName = useRef<HTMLInputElement>(null)
  const dayName = useRef<HTMLInputElement>(null)
  const rows = useRef<HTMLOListElement>(null)
  const session = draft.days[index]
  const { training, rest, weekly } = splitFor(draft)
  const copyRequired = editor.type === 'edit' && editableIndex(profile, editor.seed) < 0
  const atLimit = draft.days.length >= maxDays
  const title = editor.type === 'new' ? '新建计划' : editor.type === 'copy' ? '复制并编辑' : '编辑计划'

  function change(fields: Partial<Program>, message = '') {
    setDraft({ ...draft, ...fields })
    setError('')
    setStatus(message)
  }
  function updateSession(fields: Partial<Session>, message = '') {
    change({ days: draft.days.map((s, i) => (i === index ? { ...s, ...fields } : s)) }, message)
  }
  function updateDays(days: Session[], selected: number, message: string) {
    change({ days }, message)
    setIndex(selected)
  }
  function addDay(type: '全身' | '休息') {
    if (atLimit) return
    const position = draft.days.length
    updateDays(
      [...draft.days, newSession(type)],
      position,
      '第 ' + (position + 1) + ' 天已添加' + (type === '休息' ? '休息日' : '训练日'),
    )
  }
  function changeType(value: string) {
    const type = dayTypes.find((d) => d === value)
    if (!type || type === session.type) return
    if (type === '休息' && session.items.length) {
      setConfirm({
        title: '改为休息日？',
        message: '将移除第 ' + (index + 1) + ' 天的 ' + session.items.length + ' 个动作和对应目标。',
        action: '改为休息日',
        accept: () => updateSession(newSession('休息'), '已改为休息日'),
      })
      return
    }
    const autoName =
      session.name === newSession(session.type).name || session.type === '休息' || type === '休息'
    updateSession({ type, name: autoName ? newSession(type).name : session.name })
  }
  function copyDay() {
    if (atLimit) return
    const days = [...draft.days]
    days.splice(index + 1, 0, structuredClone(session))
    updateDays(days, index + 1, '已复制到第 ' + (index + 2) + ' 天')
  }
  function moveDay(to: number) {
    updateDays(reorder(draft.days, index, to), to, '已移至第 ' + (to + 1) + ' 天')
  }
  function removeDay() {
    setConfirm({
      title: '删除这一天？',
      message: '将从本轮移除第 ' + (index + 1) + ' 天“' + session.name + '”，后续日程依次提前。',
      action: '删除这一天',
      accept: () => {
        const days = draft.days.filter((_, i) => i !== index)
        updateDays(days, Math.min(index, days.length - 1), '已删除第 ' + (index + 1) + ' 天')
      },
    })
  }
  function showRow(i: number) {
    requestAnimationFrame(() => rows.current?.children[i]?.scrollIntoView({ block: 'nearest' }))
  }
  function commitItem(next: PlanItem) {
    if (!item) return
    const i = item.type === 'add' ? session.items.length : item.index
    const items = [...session.items]
    items[i] = next
    updateSession(
      { items },
      '第 ' +
        (i + 1) +
        ' 项' +
        (item.type === 'add' ? '已添加' : item.type === 'replace' ? '已替换' : '目标已更新'),
    )
    showRow(i)
  }
  function moveItem(i: number, to: number) {
    updateSession({ items: reorder(session.items, i, to) }, '已移至第 ' + (to + 1) + ' 项')
    showRow(to)
  }
  function removeItem(i: number) {
    const name = lib.exercise[session.items[i].exerciseId].name
    setConfirm({
      title: '删除动作？',
      message: '将从第 ' + (index + 1) + ' 天移除“' + name + '”及其训练目标。',
      action: '删除动作',
      accept: () =>
        updateSession({ items: session.items.filter((_, pos) => pos !== i) }, '已移除第 ' + (i + 1) + ' 项'),
    })
  }
  function cancel() {
    if (draft === editor.seed) return onClose()
    setConfirm({
      title: '放弃未保存的更改？',
      message: '关闭后将丢失本次编辑的内容。',
      action: '放弃更改',
      accept: onClose,
    })
  }
  function save() {
    const overwrite = editor.type === 'edit' && !copyRequired
    if (!overwrite && profile.programs.length >= maxPrograms) {
      setError('已达 ' + maxPrograms + ' 套上限。请先删除一套未排课的个人计划。')
      return
    }
    const result = readPlan(draft, lib)
    if ('error' in result) {
      setError(result.error)
      if (result.day !== undefined) setIndex(result.day)
      requestAnimationFrame(() => {
        const field = result.day === undefined ? planName : dayName
        field.current?.focus({ preventScroll: true })
        field.current?.scrollIntoView({ block: 'center' })
      })
      return
    }
    const plan = copyRequired
      ? duplicatePlan(result.data, [...profile.programs, ...lib.programs])
      : result.data
    const saved = editProfile((p) => {
      if (overwrite) {
        const pos = editableIndex(p, editor.seed)
        if (pos < 0) throw new Error('计划已更新或已排课，请另存为副本。')
        p.programs[pos] = plan
      } else {
        p.programs.push(plan)
      }
    })
    if (!saved) {
      setError('保存失败，内容已保留。请核对计划内容或档案同步状态。')
      return
    }
    onClose()
    onSaved(plan)
    notify('已保存到我的计划，当前日程未变。')
  }

  return (
    <>
      <Modal open wide title={title} onClose={cancel}>
        <div className={'stack ' + styles.editor}>
          <Field label="计划名称">
            <input
              ref={planName}
              type="text"
              maxLength={90}
              placeholder="例如：上肢与下肢交替"
              value={draft.name}
              onChange={(e) => change({ name: e.currentTarget.value })}
            />
          </Field>
          <details className={styles.description}>
            <summary>
              <span>
                计划说明 <small>（选填）</small>
              </span>
              <span>
                <small>{draft.description.length} / 480</small>
                <ChevronDown size={16} />
              </span>
            </summary>
            <textarea
              aria-label="计划说明"
              maxLength={480}
              rows={4}
              value={draft.description}
              placeholder="记录训练重点、器械选择或进阶方式"
              onChange={(e) => change({ description: e.currentTarget.value })}
            />
          </details>
          <div className={styles.cycle}>
            <div className="between">
              <h3>
                循环安排{' '}
                <small>
                  · {draft.days.length} / {maxDays} 天
                </small>
              </h3>
              <div className={styles.addDays}>
                <Button onClick={() => addDay('全身')} disabled={atLimit}>
                  <Plus />
                  添加训练日
                </Button>
                <Button onClick={() => addDay('休息')} disabled={atLimit}>
                  <Moon />
                  添加休息日
                </Button>
              </div>
            </div>
            <DayStrip
              days={draft.days}
              selected={index}
              onPick={(i) => {
                setIndex(i)
                setStatus('')
                setError('')
              }}
            />
            {atLimit && <p className="meta">一轮最多安排 {maxDays} 天。</p>}
          </div>
          <div className={styles.daySection}>
            <div className={styles.dayHeader}>
              <h3>第 {index + 1} 天</h3>
              <div className={styles.dayActions}>
                <Button
                  variant="ghost"
                  onClick={() => moveDay(index - 1)}
                  aria-label="前移一天"
                  disabled={!index}
                >
                  <ArrowLeft />
                  前移
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => moveDay(index + 1)}
                  aria-label="后移一天"
                  disabled={index === draft.days.length - 1}
                >
                  <ArrowRight />
                  后移
                </Button>
                <Button variant="ghost" onClick={copyDay} aria-label="复制这一天" disabled={atLimit}>
                  <Copy />
                  复制
                </Button>
                <Button
                  variant="ghost"
                  onClick={removeDay}
                  aria-label="删除这一天"
                  disabled={draft.days.length === 1}
                >
                  <Trash2 />
                  删除
                </Button>
              </div>
            </div>
            <div className={styles.dayFields}>
              <Field label="日程名称">
                <input
                  type="text"
                  maxLength={90}
                  value={session.name}
                  ref={dayName}
                  placeholder="例如：背部与二头"
                  onChange={(e) => updateSession({ name: e.currentTarget.value })}
                />
              </Field>
              <Field label="日类型">
                <select value={session.type} onChange={(e) => changeType(e.currentTarget.value)}>
                  {dayTypes.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </Field>
            </div>
            {session.type === '休息' && !session.items.length ? (
              <p className="meta">休息日不安排动作。要添加训练，请先更改日类型。</p>
            ) : (
              <>
                <div className="between">
                  <h3>
                    {session.items.length} 个动作 <small>· {setsFor(session)} 组</small>
                  </h3>
                  <Button
                    variant="outline"
                    onClick={() => setItem({ type: 'add' })}
                    disabled={session.type === '休息' || session.items.length >= maxItems}
                  >
                    <Plus />
                    添加动作
                  </Button>
                </div>
                {!session.items.length && (
                  <p className={styles.blank}>从动作库选第一项，再设置组数和目标范围。</p>
                )}
                {session.items.length >= maxItems && <p className="meta">每天最多安排 {maxItems} 个动作。</p>}
                <ol ref={rows} className={styles.editRows}>
                  {session.items.map((target, i) => {
                    const exercise = lib.exercise[target.exerciseId]
                    return (
                      <li key={exercise.id + '-' + i}>
                        <button
                          type="button"
                          className={styles.editTarget}
                          aria-label={'编辑' + exercise.name + '目标'}
                          onClick={() => setItem({ type: 'targets', index: i })}
                        >
                          <b>{String(i + 1).padStart(2, '0')}</b>
                          <span>
                            <strong>
                              {exercise.name}
                              <Pencil size={15} />
                            </strong>
                            <small>
                              {targetFor(target, exercise)} · RIR {target.rir} · 休 {target.rest} 秒
                            </small>
                          </span>
                        </button>
                        <div className={styles.rowActions}>
                          <Button
                            variant="ghost"
                            title="上移"
                            aria-label={'上移' + exercise.name}
                            onClick={() => moveItem(i, i - 1)}
                            disabled={!i}
                          >
                            <ArrowUp />
                          </Button>
                          <Button
                            variant="ghost"
                            title="下移"
                            aria-label={'下移' + exercise.name}
                            onClick={() => moveItem(i, i + 1)}
                            disabled={i === session.items.length - 1}
                          >
                            <ArrowDown />
                          </Button>
                          <Button
                            variant="ghost"
                            aria-label={'替换' + exercise.name}
                            onClick={() => setItem({ type: 'replace', index: i })}
                          >
                            <ArrowLeftRight />
                            替换
                          </Button>
                          <Button
                            variant="ghost"
                            title="删除"
                            aria-label={'删除' + exercise.name}
                            onClick={() => removeItem(i)}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </>
            )}
          </div>
          <footer className={styles.editorFooter}>
            {copyRequired && <p className="gold">原计划已变更或已有排课。当前修改可另存副本。</p>}
            {error && (
              <p role="alert" className="negative">
                {error}
              </p>
            )}
            <div>
              <div>
                <p>
                  {training} 练 · {rest} 休 · 折算每周 {weekly} 组
                </p>
                <div className={styles.feedback} role="status">
                  {status ? (
                    <>
                      <Check size={15} />
                      {status}
                    </>
                  ) : (
                    '保存后可单独启用并选择起始日'
                  )}
                </div>
              </div>
              <div className={styles.saveActions}>
                <Button onClick={cancel}>取消</Button>
                <Button variant="gold" onClick={save}>
                  <Save />
                  {copyRequired ? '另存为副本' : '保存计划'}
                </Button>
              </div>
            </div>
          </footer>
        </div>
      </Modal>
      {item && (
        <MovementEditor
          session={session}
          request={item}
          onCommit={commitItem}
          onClose={() => setItem(undefined)}
        />
      )}
      {confirm && <Confirm request={confirm} onClose={() => setConfirm(undefined)} />}
    </>
  )
}

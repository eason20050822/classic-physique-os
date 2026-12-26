import { useRef, useState } from 'react'
import { Eraser, Save, Trash2 } from 'lucide-react'
import { labFlags, markers } from '@/data/health'
import { getDay } from '@/lib/time'
import { editDay, notify, useApp } from '@/state'
import { labKeys } from '@/types'
import type { LabKey } from '@/types'
import { Button, Field, Gloss, Modal, Science, Segments } from '@/ui'
import { clearedDay, groups, readDraft, rowFor } from './records'
import type { Draft, EditTarget, FieldKey } from './records'
import s from './editor.module.css'

type Props = {
  target: EditTarget
  close: () => void
  saved: (key: LabKey, urgent: boolean) => void
}

const labels = { value: '实测值', low: '参考下限', high: '参考上限' }
const fieldName = (key: LabKey, field: FieldKey) => (field === 'value' ? key : key + '-' + field)

export default function Editor({ target, close, saved }: Props) {
  const { date, profile } = useApp()
  const day = getDay(profile, target.date)
  const [active, setActive] = useState(target.key)
  const [editingValue, setEditingValue] = useState<LabKey>()
  const [edits, setEdits] = useState<Draft>({})
  const [failure, setFailure] = useState('')
  const form = useRef<HTMLFormElement>(null)
  const group = markers[active].group
  const keys = groups.find((g) => g.name === group)?.keys ?? []
  const { health, ranges, dirty, changed, errors, removed } = readDraft(day, edits)
  const notes = edits.notes ?? day.health?.notes ?? ''
  const populated = labKeys.some((key) => Object.values(rowFor(day, key, edits)).some(Boolean))
  const flags = labFlags({ ...day, health, labRanges: ranges }, profile.person.sex)
  const urgent = flags.find((f) => f.urgent)
  const invalid = labKeys.find((key) => errors[key])

  function update(key: LabKey, values: Draft[LabKey]) {
    setFailure('')
    setEdits((old) => ({ ...old, [key]: { ...old[key], ...values } }))
  }
  function discard() {
    if (!dirty || window.confirm('放弃这次未保存的修改？')) close()
  }
  function save() {
    if (!dirty) return close()
    if (invalid && errors[invalid]) {
      const field = fieldName(invalid, errors[invalid].field)
      setActive(invalid)
      requestAnimationFrame(() => {
        const el = form.current?.elements.namedItem(field)
        if (el instanceof HTMLInputElement) {
          el.focus({ preventScroll: true })
          el.scrollIntoView({ block: 'center' })
        }
      })
      return
    }
    if (removed.length) {
      const items =
        removed.length > 4
          ? removed.slice(0, 3).join('、') + '等 ' + removed.length + ' 项'
          : removed.join('、')
      if (!window.confirm('将删除 ' + target.date + ' 的' + items + '。其他日期不受影响，确认保存？')) return
    }
    const success = editDay((draft) => {
      if (Object.keys(health).length) draft.health = health
      else delete draft.health
      if (Object.keys(ranges).length) draft.labRanges = ranges
      else delete draft.labRanges
    }, target.date)
    if (!success) {
      setFailure('保存失败，输入已保留。请核对档案和各项读数。')
      return
    }
    const cleared = !populated && !health.notes
    const key =
      urgent?.key ??
      changed.find((k) => flags.some((f) => f.key === k)) ??
      (changed.includes(active) ? active : changed[0]) ??
      active
    saved(key, !!urgent)
    const message = (cleared ? '已清除 ' : '已更新 ') + target.date + ' 的健康记录'
    if (urgent) notify(message + '，请先查看安全提醒。', 'red')
    else
      notify(
        message + (flags.length ? '，有 ' + flags.length + ' 项需复核。' : ''),
        flags.length ? 'gold' : 'green',
      )
  }

  function field(key: LabKey, part: FieldKey) {
    const { name, unit } = markers[key]
    const error = errors[key]?.field === part
    return (
      <label className={s.input}>
        <span>{labels[part]}</span>
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          aria-label={name + (part === 'value' ? '' : ' ' + labels[part]) + ' (' + unit + ')'}
          name={fieldName(key, part)}
          placeholder={part === 'value' ? '未测' : '选填'}
          value={rowFor(day, key, edits)[part]}
          onChange={(e) => update(key, { [part]: e.target.value })}
          onFocus={() => {
            setActive(key)
            setEditingValue(part === 'value' ? key : undefined)
          }}
          onBlur={() => setEditingValue(undefined)}
          aria-invalid={error}
          aria-describedby={error ? 'health-error-' + key : undefined}
        />
      </label>
    )
  }

  function row(key: LabKey) {
    const { name, unit } = markers[key]
    const flag = flags.find((item) => item.key === key)
    const empty = !Object.values(rowFor(day, key, edits)).some(Boolean)
    return (
      <div key={key} className={s.row} role="group" aria-label={name}>
        <div className={s.name}>
          <strong>{name}</strong>
          <span>{unit}</span>
        </div>
        {field(key, 'value')}
        {field(key, 'low')}
        {field(key, 'high')}
        <Button
          variant="ghost"
          className={'square ' + s.erase}
          aria-label={'清除' + name + '读数和参考区间'}
          title="清除这一行"
          disabled={empty}
          onClick={() => update(key, { value: '', low: '', high: '' })}
        >
          <Eraser />
        </Button>
        {errors[key] && (
          <p className={'negative ' + s.info} id={'health-error-' + key}>
            {errors[key].message}
          </p>
        )}
        {flag && editingValue !== key && (
          <p
            role={flag.urgent ? 'alert' : 'status'}
            className={(flag.urgent ? 'negative ' : 'gold ') + s.info}
          >
            <Gloss>{flag.message}</Gloss>
          </p>
        )}
      </div>
    )
  }
  return (
    <Modal open wide title={'记录指标 · ' + target.date} onClose={discard}>
      <form
        ref={form}
        className={s.form}
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        {target.date !== date && <p className={s.history}>正在编辑历史记录，当前查看日仍是 {date}。</p>}
        <p className="meta">
          核对单位后填写，没测的留空。参考区间按本次报告填写，可只填一侧，仅对这一天生效。
        </p>
        <Segments
          value={group}
          label="录入分组"
          items={groups.map((item) => ({
            value: item.name,
            label: (
              <>
                {item.name}
                {item.keys.some((key) => errors[key]) && <span className="negative"> !</span>}
              </>
            ),
          }))}
          onChange={(name) => {
            const first = groups.find((g) => g.name === name)?.keys[0]
            if (first) setActive(first)
          }}
        />
        <div>
          <div className={s.columns} aria-hidden="true">
            <span>指标与单位</span>
            <span>实测值</span>
            <span>参考下限</span>
            <span>参考上限</span>
          </div>
          {keys.map(row)}
          <Science label={markers[active].name + ' · 记录要点'}>
            <Gloss>{markers[active].note}</Gloss>
          </Science>
        </div>
        <Field label="采样备注" hint={notes.length + ' / 500 字 · 与四组指标一同保存'}>
          <textarea
            name="notes"
            value={notes}
            maxLength={500}
            placeholder="采样时间、空腹情况、实验室或近期训练。报告只有大于或小于标记时，可在这里抄下原文。"
            onChange={(e) => {
              setFailure('')
              setEdits({ ...edits, notes: e.target.value })
            }}
          />
        </Field>
        <footer className={s.footer}>
          {invalid && (
            <p role="alert" className="negative">
              请核对{markers[invalid].group}组的{markers[invalid].name}。
            </p>
          )}
          {urgent && !keys.includes(urgent.key) && (
            <p role="alert" className="negative">
              {markers[urgent.key].name}触发暂停训练提醒。请先查看{markers[urgent.key].group}组的提示。
            </p>
          )}
          {failure && (
            <p role="alert" className="negative">
              {failure}
            </p>
          )}
          <div className={s.buttons}>
            <Button
              variant="ghost"
              disabled={!populated && !notes}
              onClick={() => {
                setFailure('')
                setEdits(clearedDay())
              }}
            >
              <Trash2 />
              清空本日
            </Button>
            <Button onClick={discard}>取消</Button>
            <Button variant="gold" type="submit" disabled={!dirty}>
              <Save />
              保存记录
            </Button>
          </div>
        </footer>
      </form>
    </Modal>
  )
}

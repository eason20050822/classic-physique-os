import { useState } from 'react'
import { ClipboardCopy, Save } from 'lucide-react'
import { intakeFor, mealInProgress } from '@/lib/diet'
import { editDay, notify, useApp } from '@/state'
import { PeakLogSchema } from '@/types'
import type { Day } from '@/types'
import { Button, Field, Modal, Num } from '@/ui'
import { fromDiet, measured, metrics, numberText, writeLog } from './records'
import type { Amounts, Metric } from './records'
import s from './week.module.css'

function invalid({ name, max, unit, key }: Metric) {
  const whole = key === 'load' || key === 'cardio'
  return name + '可留空，或填写 0～' + max + ' ' + unit + (whole ? ' 的整数。' : '。')
}

export default function LogEditor({ day, close }: { day: Day; close: () => void }) {
  const { lib, date } = useApp()
  const original = measured(day)
  const [edits, setEdits] = useState<Amounts>({})
  const [noteEdit, setNotes] = useState<string>()
  const values = { ...original, ...edits }
  const notes = noteEdit ?? day.peak?.notes ?? ''
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const intake = day.date <= date ? intakeFor(day, lib) : undefined
  const partial = mealInProgress(day, date)
  const sourceName = day.meals.length ? (partial ? '已吃记录 · 仍在记录' : '已吃记录') : '整日饮食汇总'
  const changes = metrics.filter(({ key }) => values[key] !== original[key])
  const dirty = changes.length > 0 || (day.peak?.notes ?? '') !== notes
  const discard = () => {
    if (!dirty || window.confirm('放弃尚未保存的实测修改？')) close()
  }
  function copy() {
    if (!intake) return
    const next = fromDiet(intake)
    const outOfRange = metrics.find(({ key, max }) => (next[key] ?? 0) > max)
    if (outOfRange) {
      setCopied(false)
      setError(sourceName + '中的' + outOfRange.name + '超出可记录范围，请先核对食材份量或单位。')
      return
    }
    setEdits({ ...edits, ...next })
    setError('')
    setCopied(true)
  }
  function save() {
    if (day.date > date) return setError('请先切换到记录当天。')
    const checked = PeakLogSchema.safeParse(values)
    if (!checked.success) {
      const field = metrics.find(({ key }) => checked.error.issues.some((e) => e.path[0] === key))
      return setError(field ? invalid(field) : '请检查各项数值和单位。')
    }
    const cleared: string[] = changes.filter(({ key }) => values[key] === undefined).map(({ name }) => name)
    if (day.peak?.notes && !notes.trim()) cleared.push('状态笔记')
    if (cleared.length && !window.confirm('将清除 ' + day.date + ' 的' + cleared.join('、') + '。确认保存？'))
      return
    if (!editDay((draft) => writeLog(draft, checked.data, notes), day.date)) {
      setError('未能保存，请核对数值和档案状态。')
      return
    }
    close()
    notify('已保存 ' + day.date + ' 实测')
  }
  return (
    <Modal open onClose={discard} title={day.date + ' · 编辑实测'}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault()
          save()
        }}
      >
        <div className={s.dietBox}>
          {intake ? (
            <>
              <div className="between">
                <h3>{sourceName}</h3>
                <Button variant="outline" onClick={copy}>
                  <ClipboardCopy />
                  抄入实测
                </Button>
              </div>
              <p>
                碳水 {numberText(intake.carbs, 1)} g · 钠 {numberText(intake.sodium, 0)} mg · 钾{' '}
                {numberText(intake.potassium, 0)} mg
              </p>
              <p className="meta" role="status">
                {copied
                  ? dirty
                    ? '已填入下方三项，保存后生效。原饮食记录保留。'
                    : '三项与已保存的实测一致。'
                  : '抄入会替换下方碳水、钠和钾，保留原饮食记录。'}
              </p>
            </>
          ) : (
            <p className="meta">当天还没有已吃记录或整日汇总。可直接填写实测，计划餐单不计入。</p>
          )}
        </div>
        <div className={s.inputGrid}>
          {metrics.map((field) => {
            const { name, key, unit, max } = field
            const whole = key === 'load' || key === 'cardio'
            return (
              <Num
                key={key}
                label={name}
                value={values[key]}
                unit={unit}
                min={0}
                max={max}
                step={whole ? 1 : 'any'}
                placeholder="未记录"
                inputMode={whole ? 'numeric' : 'decimal'}
                onInvalid={() => setError(invalid(field))}
                onChange={(value) => {
                  setEdits({ ...edits, [key]: value })
                  if (key === 'carbs' || key === 'sodium' || key === 'potassium') setCopied(false)
                  setError('')
                }}
              />
            )
          })}
        </div>
        <p className="meta">
          训练负荷按原定工作组数的比例填写。饮水与饮食页、有氧分钟与恢复页双向同步，清空也会同步。缺失项留空，确实没做填
          0。
        </p>
        <Field label="状态笔记" hint={notes.length + ' / 500'}>
          <textarea
            placeholder="记录灯光、消化和排练感受"
            value={notes}
            rows={2}
            maxLength={500}
            onChange={(event) => setNotes(event.target.value)}
          />
        </Field>
        {error && (
          <p className="negative" role="alert">
            {error}
          </p>
        )}
        <div className={s.editorActions}>
          <Button onClick={discard}>取消</Button>
          <Button disabled={!dirty} type="submit" variant="gold">
            <Save />
            保存实测
          </Button>
        </div>
      </form>
    </Modal>
  )
}

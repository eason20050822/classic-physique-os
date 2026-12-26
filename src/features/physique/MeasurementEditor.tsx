import { useState } from 'react'
import { ChevronDown, Eraser, RotateCcw, Save, ScanLine } from 'lucide-react'
import { measureTips, ratioTargets, outlyingTargets } from '@/lib/physique'
import { getDay } from '@/lib/time'
import { BodyOptions } from '@/shell/ProfileFields'
import { editDay, editProfile, notify, useApp } from '@/state'
import { DaySchema, measurements, MeasurementSchema } from '@/types'
import type { Measurements } from '@/types'
import { Button, Gloss, Modal, Num } from '@/ui'
import { fieldName, metrics, names, readout, units } from './readings'
import type { Measure, Metric } from './readings'
import s from './physique.module.css'

type Values = Partial<Record<Metric, number>>
type Props = { when: string | undefined; close: () => void }

function bounds(key: Metric) {
  const schema = (
    key === 'weight' || key === 'bodyFat' ? DaySchema.shape[key] : MeasurementSchema.shape[key]
  ).unwrap()
  return { min: schema.minValue ?? undefined, max: schema.maxValue ?? undefined }
}

function tapeOnly(data: Values) {
  const result: Measurements = {}
  for (const key of measurements) {
    const value = data[key]
    if (value !== undefined) result[key] = value
  }
  return result
}

export default function MeasurementEditor({ when, close }: Props) {
  const { date, profile } = useApp()
  const { person } = profile
  const day = getDay(profile, when ?? date)
  const isGoal = !when
  const fields = isGoal ? measurements : metrics
  const saved: Values = isGoal
    ? (person.targets ?? {})
    : { ...day.measurements, weight: day.weight, bodyFat: day.bodyFat }
  // Only dirty fields shadow the shared record. A quick log entered before opening
  // the editor, or another field edited in this tab, remains part of the draft.
  const [edits, setEdits] = useState<Values>({})
  const data = { ...saved, ...edits }
  const [estimate, setEstimate] = useState(false)
  const [look, setLook] = useState(false)
  const [guide, setGuide] = useState(false)
  const [error, setError] = useState('')
  const dirty = fields.some((key) => data[key] !== saved[key])
  const hasTape = measurements.some((key) => data[key] !== undefined)
  const tape = tapeOnly(data)
  const references =
    isGoal && MeasurementSchema.safeParse(tape).success ? ratioTargets(person.height, tape) : undefined
  const excluded = references ? outlyingTargets(references) : []
  const erased = fields.filter((key) => data[key] === undefined && saved[key] !== undefined)

  function update(key: Metric, value?: number) {
    if (value !== undefined && !Number.isFinite(value)) {
      setError('请核对' + names[key] + '的数字格式。')
      return
    }
    setError('')
    if (key === 'bodyFat') setEstimate(false)
    setEdits((prev) => ({ ...prev, [key]: value }))
  }
  function clearTape() {
    const next = { ...edits }
    for (const key of measurements) next[key] = undefined
    setEdits(next)
    setError('')
  }
  function discard() {
    if (!dirty || window.confirm('放弃这次未保存的修改？')) close()
  }
  function save() {
    if (!dirty) return close()
    if (!MeasurementSchema.safeParse(tape).success) {
      setError('请核对各部位的读数，单位为厘米。')
      return
    }
    if (erased.length > 0) {
      const labels = erased.map((key) => names[key]).join('、')
      const question = isGoal
        ? '将移除' + labels + '的自定义目标，按默认比例重算。确认保存？'
        : '将删除 ' + when + ' 的' + labels + '记录。其他日期不受影响，确认保存？'
      if (!window.confirm(question)) return
    }
    const success = when
      ? editDay((draft) => {
          if (hasTape) draft.measurements = tape
          else delete draft.measurements
          if (data.weight === undefined) delete draft.weight
          else draft.weight = data.weight
          if (data.bodyFat === undefined) delete draft.bodyFat
          else draft.bodyFat = data.bodyFat
        }, when)
      : editProfile((draft) => {
          if (hasTape) draft.person.targets = tape
          else delete draft.person.targets
        })
    if (!success) {
      setError('没有保存成功，请核对数值范围和档案状态。输入已经保留。')
      return
    }
    close()
    notify(when ? '已更新 ' + when + ' 的形体记录' : hasTape ? '已保存个人围度目标' : '已恢复默认比例')
  }
  function numberInput(key: Metric, label: string, placeholder = '未测留空') {
    const limit = bounds(key)
    const value = data[key]
    const invalid =
      value !== undefined &&
      ((limit.min !== undefined && value < limit.min) || (limit.max !== undefined && value > limit.max))
    return (
      <div className={s.editorField}>
        <Num
          name={key}
          label={label}
          unit={key === 'weight' || key === 'bodyFat' ? units(key) : undefined}
          value={value}
          aria-invalid={invalid}
          aria-describedby={invalid ? 'range-' + key : undefined}
          placeholder={placeholder}
          {...limit}
          onInvalid={() => setError('请核对标出的数值与单位。')}
          onChange={(n) => update(key, n)}
        />
        {invalid && (
          <small className="negative" id={'range-' + key}>
            范围 {limit.min}～{limit.max} {units(key)}
          </small>
        )}
      </div>
    )
  }

  function inputField(key: Measure) {
    const placeholder = isGoal ? '默认 ' + readout(references?.[key]) : undefined
    return (
      <div key={key} className={s.editorField}>
        {numberInput(key, isGoal ? fieldName(key) + '目标' : fieldName(key), placeholder)}
        {guide && (
          <p className="meta">
            <Gloss>{measureTips[key]}</Gloss>
          </p>
        )}
      </div>
    )
  }

  return (
    <Modal open title={isGoal ? '围度目标' : '记录围度 · ' + when} onClose={discard}>
      <form
        className={s.editor}
        onSubmit={(event) => {
          event.preventDefault()
          save()
        }}
      >
        {isGoal ? (
          <p>净身高 {person.height} cm。留空的项目使用默认比例，修改腰围目标会联动其他留空的围度。</p>
        ) : (
          <>
            {when !== date && <p className={s.hint}>正在修改历史记录，当前查看日期仍为 {date}。</p>}
            <div className={s.twoInputs}>
              {numberInput('weight', '晨重')}
              {numberInput('bodyFat', '体脂估值')}
            </div>
            <div className={s.fatAction}>
              <span className="meta">起床后、进食前称重。</span>
              <Button
                variant="outline"
                className="small"
                aria-expanded={look}
                onClick={() => setLook((v) => !v)}
              >
                <ScanLine />
                {look ? '收起图解' : '看图估算'}
              </Button>
            </div>
            {look && (
              <div className={s.fatGuide}>
                <BodyOptions
                  data={{ ...person, bodyFat: data.bodyFat, fatEstimated: estimate }}
                  onChange={(patch) => {
                    update('bodyFat', patch.bodyFat)
                    setEstimate(!!patch.fatEstimated)
                  }}
                />
                <p className="meta">所选体脂仅作视觉参考，保存到这一天，不修改建档资料。</p>
              </div>
            )}
          </>
        )}
        <div className={s.formTitle}>
          <h3>
            {isGoal ? '个人参考' : '七项测量'} <small>cm</small>
          </h3>
          <Button className="small" variant="ghost" aria-expanded={guide} onClick={() => setGuide((v) => !v)}>
            测量方法 <ChevronDown className={guide ? s.flip : ''} />
          </Button>
        </div>
        <div className={s.twoInputs}>
          {measurements.map(inputField)}
          <Button className={s.reset} variant="ghost" disabled={!hasTape} onClick={clearTape}>
            {isGoal ? (
              <>
                <RotateCcw />
                恢复默认比例
              </>
            ) : (
              <>
                <Eraser />
                清空围度
              </>
            )}
          </Button>
        </div>
        <p className="meta">
          {isGoal
            ? '自定义值只用于个人外观对照。点击保存后更新参考线。'
            : '只填这天测过的项目。清空已有读数并保存，可删除该项。'}
        </p>
        {excluded.length > 0 && (
          <p className="gold" role="status">
            {excluded.map((key) => names[key]).join('、')}
            按比例推算后超出可记录范围，暂不参与弱项排序。请核对腰围或手动填写相应目标。
          </p>
        )}
        {error && (
          <p className="negative" role="alert">
            {error}
          </p>
        )}
        <div className={s.formActions}>
          <Button onClick={discard}>取消</Button>
          <Button variant="gold" type="submit" disabled={!dirty}>
            <Save />
            {isGoal ? '保存目标' : '保存记录'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

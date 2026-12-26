import { useState } from 'react'
import { Check, Save } from 'lucide-react'
import { editDay, getState, notify, useApp } from '@/state'
import { cardioTypes, joints, RecoverySchema } from '@/types'
import type { Joint, Recovery } from '@/types'
import { Button, Field, Modal, Num, Term } from '@/ui'
import { changesSince, fields, heat, mergeRecovery, ratings, sections } from './model'
import type { Section } from './model'
import s from './editor.module.css'

interface Controls {
  value: Recovery
  update: (change: Recovery) => void
}

function StateFields({ value, update }: Controls) {
  return (
    <>
      <Num
        label={fields.sleep}
        unit="小时"
        min={0}
        max={24}
        placeholder="例如 7.5"
        value={value.sleep}
        onChange={(sleep) => update({ sleep })}
      />
      {ratings.map(({ key, title, min, max }) => (
        <fieldset key={key} className={s.scale}>
          <legend>{title}</legend>
          <div className={s.options}>
            {[1, 2, 3, 4, 5, undefined].map((n) => (
              <button
                type="button"
                key={n ?? 'blank'}
                aria-pressed={value[key] === n}
                aria-label={title + (n === undefined ? '未记' : ' ' + n + ' 分')}
                onClick={() => update({ [key]: n })}
              >
                {n ?? '未记'}
              </button>
            ))}
          </div>
          <div className={s.endpoints}>
            <small>1 {min}</small>
            <small>5 {max}</small>
          </div>
        </fieldset>
      ))}
    </>
  )
}

function JointFields({ value, update }: Controls) {
  const pain = value.pain ?? {}
  const set = (joint: Joint, next?: number) => update({ pain: { [joint]: next } })
  const missing = joints.filter((j) => pain[j] === undefined)
  const fillZero = () => {
    const next: NonNullable<Recovery['pain']> = {}
    for (const j of missing) next[j] = 0
    update({ pain: next })
  }
  const severe = joints.filter((j) => {
    const n = pain[j]
    return n !== undefined && Number.isInteger(n) && n >= 7 && n <= 10
  })
  return (
    <>
      <div className="between">
        <p>0 无痛，10 最痛</p>
        {missing.length > 0 && (
          <Button variant="outline" onClick={fillZero}>
            <Check />
            {missing.length === joints.length ? '六处都无痛' : '未填处记为 0'}
          </Button>
        )}
      </div>
      <div className={s.joints}>
        {joints.map((j) => {
          const n = pain[j]
          return (
            <div key={j} className={s.joint} data-level={heat(n)}>
              <span>{j}</span>
              <input
                type="range"
                min={-1}
                max={10}
                step={1}
                value={n ?? -1}
                aria-label={j + '部不适滑块'}
                aria-valuetext={n === undefined ? '未记录' : n + ' 分'}
                onChange={(e) => {
                  const score = e.currentTarget.valueAsNumber
                  set(j, score < 0 ? undefined : score)
                }}
              />
              <input
                type="number"
                inputMode="numeric"
                value={n ?? ''}
                min={0}
                max={10}
                step={1}
                aria-label={j + '部不适评分'}
                placeholder="—"
                onChange={(e) =>
                  set(j, e.currentTarget.value === '' ? undefined : e.currentTarget.valueAsNumber)
                }
              />
            </div>
          )
        })}
      </div>
      <p className="meta">滑到最左侧或清空数字即为未记录。只填实际感受，没测的部位留空。</p>
      {!!severe.length && (
        <p role="alert" className="negative">
          {severe.join('、')}不适明显，先停练并及时就医评估。
        </p>
      )}
    </>
  )
}

function ActivityFields({ value, update }: Controls) {
  return (
    <>
      <Num
        label={fields.steps}
        min={0}
        max={150000}
        inputMode="numeric"
        step={1}
        value={value.steps}
        onChange={(steps) => update({ steps })}
        placeholder="未记录"
      />
      <Field label={fields.cardio}>
        <select
          value={value.cardio ?? ''}
          onChange={(e) =>
            update({
              cardio: cardioTypes.find((v) => v === e.currentTarget.value),
            })
          }
        >
          <option value="">未记录</option>
          {cardioTypes.map((v) => (
            <option key={v} value={v}>
              {v === 'LISS' ? 'LISS · 低强度稳态有氧' : v}
            </option>
          ))}
        </select>
      </Field>
      <div className={s.pair}>
        {(['minutes', 'trainingMinutes'] as const).map((key) => (
          <Num
            key={key}
            label={fields[key]}
            unit="分钟"
            min={0}
            max={720}
            step={1}
            inputMode="numeric"
            value={value[key]}
            placeholder="未记录"
            onChange={(v) => update({ [key]: v })}
          />
        ))}
      </div>
      <p className="meta">
        当天没有运动填 0，不清楚就留空。有氧分钟会同步至巅峰周实测。
        {(value.minutes ?? 0) > 0 && !value.cardio && (
          <>
            未选类型时按 <Term>LISS</Term> 粗估。
          </>
        )}
      </p>
    </>
  )
}

const rangeHelp = {
  state: '睡眠时长请填 0～24 小时，可用小数。每项感受可选 1～5 分，也可以留空。',
  pain: '每处不适请填 0～10 的整数，也可以留空。',
  activity: '步数请填 0～150000 的整数，两项时长各填 0～720 的整数。未记录的项目可以留空。',
}

export function Editor({ section, close }: { section: Section; close: () => void }) {
  const { day, date } = useApp()
  const [edits, setEdits] = useState<Recovery>({})
  const [error, setError] = useState('')
  const current = day.recovery ?? {}
  const value = mergeRecovery(current, edits)
  const { changed, cleared } = changesSince(current, value)
  const dirty = !!changed.length
  const update = (change: Recovery) => {
    setEdits((prev) =>
      change.pain ? { ...prev, pain: { ...prev.pain, ...change.pain } } : { ...prev, ...change },
    )
    setError('')
  }
  const discard = () => {
    if (!dirty || window.confirm('放弃尚未保存的修改？')) close()
  }
  const save = () => {
    if (!dirty) return
    const checked = RecoverySchema.safeParse(value)
    if (!checked.success) return setError(rangeHelp[section])
    if (cleared.length && !window.confirm('将清除 ' + date + ' 的' + cleared.join('、') + '。确认保存？'))
      return
    if (
      !editDay((draft) => {
        if (Object.keys(checked.data).length) draft.recovery = checked.data
        else delete draft.recovery
      }, date)
    )
      return setError('未能保存，请检查数值和档案状态后再试。')
    close()
    const { brain } = getState()
    const summary = brain.pause
      ? '暂停训练，请先处理提醒'
      : brain.confidence === '待记录' || section === 'activity'
        ? '已更新' + sections[section]
        : '战备 ' + brain.readiness + ' 分 · ' + brain.readinessText
    notify(date + ' · ' + summary, brain.pause ? 'red' : 'green')
    if (brain.pause) window.scrollTo({ top: 0, behavior: 'instant' })
  }
  const Inputs = section === 'state' ? StateFields : section === 'pain' ? JointFields : ActivityFields
  return (
    <Modal open title={sections[section] + ' · ' + date} onClose={discard}>
      <form
        className={s.form}
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
        onInvalid={() => setError(rangeHelp[section])}
      >
        <Inputs value={value} update={update} />
        {error && (
          <p role="alert" className="negative">
            {error}
          </p>
        )}
        <div className={s.actions}>
          <Button onClick={discard}>取消</Button>
          <Button type="submit" variant="gold" disabled={!dirty}>
            <Save />
            保存记录
          </Button>
        </div>
      </form>
    </Modal>
  )
}

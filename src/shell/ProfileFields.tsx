import { useState } from 'react'
import { ChevronDown, ScanLine } from 'lucide-react'
import { goals } from '@/types'
import type { Person } from '@/types'
import type { Starter } from '@/lib/onboarding'
import { Button, Field, Num, Segments } from '@/ui'
import { addDays, today } from '@/lib/time'
import s from './person.module.css'

export type Draft = Partial<Starter> & Pick<Starter, 'name' | 'goal' | 'frequency' | 'sex' | 'fatEstimated'>
export const basic: Draft = { name: '', goal: '增肌', frequency: 3, sex: '男', years: 0, fatEstimated: false }
export function asStarter(v: Draft): Starter | undefined {
  if (v.age === undefined || v.height === undefined || v.years === undefined || v.weight === undefined) return
  return { ...v, age: v.age, height: v.height, weight: v.weight, years: v.years }
}
export function startingValues(person: Person): Draft {
  const {
    name,
    goal,
    frequency,
    sex,
    age,
    height,
    weight,
    years,
    fatEstimated,
    bodyFat,
    show,
    activity,
    maintenance,
    league,
  } = person
  return {
    name,
    goal,
    frequency,
    sex,
    age,
    height,
    weight,
    years,
    fatEstimated,
    bodyFat,
    show,
    activity,
    maintenance,
    league,
  }
}

export function BodyOptions({ data, onChange }: { data: Draft; onChange: (patch: Partial<Draft>) => void }) {
  const male = data.sex === '男'
  const values = male ? [10, 17, 24, 32] : [19, 25, 32, 39]
  const bands = male ? ['7–13%', '14–20%', '21–27%', '28% 以上'] : ['16–22%', '23–28%', '29–35%', '36% 以上']
  return (
    <div className={s.estimate}>
      <div className={s.types}>
        {bands.map((label, i) => (
          <button
            type="button"
            key={label}
            aria-label={'粗估 ' + label}
            aria-pressed={data.fatEstimated && data.bodyFat === values[i]}
            onClick={() => onChange({ bodyFat: values[i], fatEstimated: true })}
          >
            <i
              style={{
                backgroundImage: 'url(' + import.meta.env.BASE_URL + 'images/body-types.webp)',
                backgroundPosition: [5, 35, 65, 95][i] + '% ' + (male ? 0 : 100) + '%',
              }}
            />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <p className="meta">
        找一张外观接近的图，先用区间里的代表值建档。肌肉量、姿势和光线都会影响判断，图示未经测量校准。
      </p>
      <Button
        className="small"
        variant="ghost"
        onClick={() => onChange({ bodyFat: undefined, fatEstimated: false })}
      >
        不确定，跳过体脂
      </Button>
    </div>
  )
}
export function ProfileFields({
  data,
  set,
  start = today(),
  editing = false,
}: {
  data: Draft
  set: (draft: Draft) => void
  start?: string
  editing?: boolean
}) {
  const [guide, toggle] = useState(false)
  const patch = (p: Partial<Draft>) => set({ ...data, ...p })
  const targetDay = data.show ?? addDays(start, 111)
  return (
    <div className={s.form}>
      <div className={s.group}>
        <span>当前目标</span>
        <Segments
          label="当前目标"
          value={data.goal}
          items={goals.map((v) => ({ value: v, label: v }))}
          onChange={(goal) => patch({ goal })}
        />
      </div>
      <div className={s.two}>
        <Num
          label="身高"
          unit="cm"
          placeholder="例如 178"
          min={120}
          max={235}
          required
          value={data.height}
          onChange={(height) => patch({ height })}
        />
        <Num
          label={editing ? '起始体重' : '体重'}
          unit="kg"
          placeholder="例如 75"
          min={25}
          max={400}
          required
          value={data.weight}
          onChange={(weight) => patch({ weight })}
        />
        <Field label="生理性别">
          <select
            value={data.sex}
            onChange={(e) =>
              patch({
                sex: e.target.value === '女' ? '女' : '男',
                ...(data.fatEstimated ? { fatEstimated: false, bodyFat: undefined } : {}),
              })
            }
          >
            <option>男</option>
            <option>女</option>
          </select>
        </Field>
        <Num
          label="年龄"
          unit="岁"
          min={18}
          max={90}
          step={1}
          value={data.age}
          onChange={(age) => patch({ age })}
          placeholder="18 至 90"
          inputMode="numeric"
          required
        />
        <Num
          label="训练年限"
          unit="年"
          min={0}
          max={70}
          value={data.years}
          onChange={(years) => patch({ years })}
          required
        />
        <Field label="每周能练几天">
          <select value={data.frequency} onChange={(e) => patch({ frequency: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>
                {n} 天
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className={s.fat}>
        <Num
          label={data.fatEstimated ? '体脂估值' : editing ? '起始体脂率' : '体脂率'}
          unit="%"
          placeholder="可跳过"
          min={2}
          max={75}
          value={data.bodyFat}
          onChange={(bodyFat) => patch({ bodyFat, fatEstimated: false })}
        />
        <Button variant="outline" aria-expanded={guide} onClick={() => toggle(!guide)}>
          <ScanLine />
          {guide ? '收起图解' : '看图估算'}
        </Button>
      </div>
      {guide && <BodyOptions data={data} onChange={patch} />}
      {(data.goal === '备赛' || editing) && (
        <Field
          label="比赛日"
          hint={
            editing
              ? '参考日期可用于赛程演练。只有备赛目标会自动进入巅峰周。'
              : '默认给出 16 周练习日程。请按实际赛历修改。'
          }
        >
          <input
            type="date"
            required
            min={start}
            max="2200-12-31"
            value={targetDay}
            onChange={(e) => patch({ show: e.target.value })}
          />
        </Field>
      )}
      <details className={s.advanced} open={editing || undefined}>
        <summary>
          称呼与热量设置{!editing && '（可选）'}
          <ChevronDown size={15} />
        </summary>
        <div className="stack">
          <Field label="档案称呼">
            <input
              type="text"
              value={data.name}
              onChange={(e) => patch({ name: e.target.value })}
              maxLength={90}
              placeholder="我的档案"
            />
          </Field>
          <div className={s.two}>
            <Num
              label="活动系数"
              placeholder="按训练日估算"
              min={1.1}
              max={2.3}
              value={data.activity}
              onChange={(activity) => patch({ activity })}
            />
            <Num
              label="维持量"
              unit="kcal"
              placeholder="自动估算"
              min={1200}
              max={9000}
              value={data.maintenance}
              onChange={(maintenance) => patch({ maintenance })}
            />
          </div>
          <p className="meta">没有可靠的维持热量记录就留空。填入后优先采用此值，活动系数只用于自动估算。</p>
        </div>
      </details>
    </div>
  )
}

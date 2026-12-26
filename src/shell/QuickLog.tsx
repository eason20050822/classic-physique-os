import { useState } from 'react'
import { Save } from 'lucide-react'
import { useApp, patchDay, navigate, notify, getState } from '@/state'
import { Button, Field, Modal, Num, Tag } from '@/ui'
import s from './tools.module.css'
export default function QuickLog({ close }: { close: () => void }) {
  const { day, date, mode } = useApp()
  const [weight, setWeight] = useState(day.weight)
  const [fat, setFat] = useState(day.bodyFat)
  const [waist, setWaist] = useState(day.measurements?.waist)
  const [sleep, setSleep] = useState(day.recovery?.sleep)
  const [steps, setSteps] = useState(day.recovery?.steps)
  const [water, setWater] = useState(day.water)
  const [notes, setNotes] = useState(day.notes ?? '')
  const [message, setMessage] = useState('')
  const changed =
    weight !== day.weight ||
    fat !== day.bodyFat ||
    waist !== day.measurements?.waist ||
    sleep !== day.recovery?.sleep ||
    steps !== day.recovery?.steps ||
    water !== day.water ||
    notes !== (day.notes ?? '')
  function discard() {
    return !changed || confirm('放弃刚才未保存的修改？')
  }
  function save() {
    if (!changed) return close()
    const clear = [
      weight === undefined && day.weight !== undefined,
      fat === undefined && day.bodyFat !== undefined,
      waist === undefined && day.measurements?.waist !== undefined,
      sleep === undefined && day.recovery?.sleep !== undefined,
      steps === undefined && day.recovery?.steps !== undefined,
      water === undefined && day.water !== undefined,
      !notes.trim() && day.notes,
    ].some(Boolean)
    if (clear && !confirm('留空的已有项目将从当天记录中删除。继续保存？')) return
    if (
      !patchDay(
        {
          weight,
          bodyFat: fat,
          water,
          ...(waist !== day.measurements?.waist ? { measurements: { waist } } : {}),
          ...(sleep !== day.recovery?.sleep || steps !== day.recovery?.steps
            ? { recovery: { sleep, steps } }
            : {}),
          notes: notes.trim() || undefined,
        },
        date,
      )
    ) {
      setMessage('未能保存，请复核数值及档案状态。')
      return
    }
    close()
    const { brain } = getState()
    notify(
      '已更新 ' + date + (brain.confidence === '待记录' ? '' : ' · 战备 ' + brain.readiness + ' 分'),
      brain.pause ? 'red' : 'green',
    )
  }
  return (
    <Modal
      open
      title="快速记录"
      onClose={() => {
        if (discard()) close()
      }}
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="between">
          <strong>{date}</strong>
          <Tag tone={mode === 'demo' ? 'gold' : 'green'}>{mode === 'demo' ? '体验档案' : '个人档案'}</Tag>
        </div>
        <div className={s.two}>
          <Num label="晨重" min={25} max={400} unit="kg" value={weight} onChange={setWeight} />
          <Num label="体脂率" min={2} max={75} unit="%" value={fat} onChange={setFat} />
          <Num label="腰围" min={35} max={250} unit="cm" value={waist} onChange={setWaist} />
          <Num label="昨晚睡眠" unit="小时" min={0} max={24} value={sleep} onChange={setSleep} />
          <Num
            label="当日步数"
            step={1}
            min={0}
            max={150000}
            inputMode="numeric"
            value={steps}
            onChange={setSteps}
          />
          <Num label="全天饮水" unit="L" min={0} max={20} value={water} onChange={setWater} />
        </div>
        <Field label="今日笔记" hint="早上起床、如厕后、进食前称重，穿着尽量一致。">
          <textarea rows={2} value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {message && (
          <p role="alert" className="negative">
            {message}
          </p>
        )}
        <Button type="submit" variant="gold">
          <Save />
          保存记录
        </Button>
        <div className="between">
          <small>更多记录</small>
          {(
            [
              ['recovery', '关节与疲劳'],
              ['checkin', '形体照片'],
              ['health', '体检'],
            ] as const
          ).map(([id, name]) => (
            <Button
              key={id}
              className="small"
              variant="ghost"
              onClick={() => {
                if (discard()) {
                  close()
                  navigate(id)
                }
              }}
            >
              {name}
            </Button>
          ))}
        </div>
      </form>
    </Modal>
  )
}

import { useState } from 'react'
import { Camera, Pencil, Save, ScanFace } from 'lucide-react'
import { assessLook, previousMorning } from '@/lib/stage'
import { addDays, fmt, signed } from '@/lib/time'
import { editDay, navigate, notify, useApp } from '@/state'
import { openQuickLog } from '@/state/overlays'
import { isoDate } from '@/types'
import { Button, Card, Insight, Modal, Num, Title } from '@/ui'
import { shortDate } from './records'
import s from './week.module.css'

const grades = [
  { key: 'vascularity', label: '血管清晰度', anchors: '模糊 → 清晰' },
  { key: 'fullness', label: '肌肉饱满度', anchors: '扁平 → 饱满' },
  { key: 'retention', label: '持水感', anchors: '低 → 高' },
] as const

function PreviousEditor({ date, close }: { date: string; close: () => void }) {
  const [value, setValue] = useState<number>()
  const [error, setError] = useState('')
  const discard = () => {
    if (value === undefined || window.confirm('放弃补录昨日晨重？')) close()
  }
  return (
    <Modal title="补录昨日晨重" open onClose={discard}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault()
          if (!value || !Number.isFinite(value) || value < 25 || value > 400)
            return setError('晨重须在 25～400 kg 之间。')
          if (
            !editDay((draft) => {
              draft.weight = value
            }, date)
          )
            return setError('未能保存，请检查档案状态。')
          close()
          notify('已补录 ' + date + ' 晨重')
        }}
      >
        <Num
          label={date + ' 晨重'}
          unit="kg"
          value={value}
          required
          min={25}
          max={400}
          onChange={setValue}
          onInvalid={() => setError('晨重须在 25～400 kg 之间。')}
        />
        <p className="meta">只写入 {date}。没有称重记录可留待下次比较。</p>
        {error && (
          <p className="negative" role="alert">
            {error}
          </p>
        )}
        <div className={s.editorActions}>
          <Button onClick={discard}>取消</Button>
          <Button type="submit" variant="gold" disabled={!value}>
            <Save />
            保存晨重
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function Morning() {
  const { day, date, profile, brain } = useApp()
  const [priorOpen, setPriorOpen] = useState(false)
  const previous = previousMorning(profile.days, date)
  const yesterday = addDays(date, -1)
  const delta = day.weight !== undefined && previous !== undefined ? day.weight - previous : undefined
  const look = assessLook(day.peak ?? {}, day.weight, previous, brain.pause)
  const anyGrade = grades.some(({ key }) => day.peak?.[key] !== undefined)
  function reset() {
    if (!window.confirm('清除 ' + date + ' 的三项外观评分？晨重和实测将保留。')) return
    if (
      editDay((draft) => {
        if (draft.peak) for (const { key } of grades) delete draft.peak[key]
      }, date)
    )
      notify('已清除 ' + date + ' 外观评分', 'muted')
  }

  return (
    <Card className={s.morning}>
      <Title
        icon={<ScanFace size={20} />}
        sub={date + ' · 同一位置、光线，训练前比较'}
        action={
          <Button variant="soft" onClick={openQuickLog}>
            <Pencil />
            {day.weight ? '改晨重' : '记晨重'}
          </Button>
        }
      >
        晨间状态
      </Title>
      <div className={s.weights}>
        <div>
          <small>当日晨重</small>
          <p>
            <strong className="figure">{fmt(day.weight, 2)}</strong>
            {day.weight && <small>kg</small>}
          </p>
        </div>
        <div>
          <small>昨日 · {shortDate(yesterday)}</small>
          {previous !== undefined || !isoDate.safeParse(yesterday).success ? (
            <p>
              <strong className="figure">{fmt(previous, 2)}</strong>
              {previous !== undefined && <small>kg</small>}
            </p>
          ) : (
            <button type="button" onClick={() => setPriorOpen(true)}>
              补录昨日
            </button>
          )}
        </div>
        <div>
          <small>较昨日</small>
          <p>
            <strong className="figure">{signed(delta, 2)}</strong>
            {delta !== undefined && <small>kg</small>}
          </p>
        </div>
      </div>
      <div aria-live="polite">
        <Insight advice={{ key: 'peak-look', ...look }} />
      </div>
      <div className={s.ratings}>
        {grades.map(({ key, label, anchors }) => (
          <div className={s.rating} key={key}>
            <div>
              <h3>{label}</h3>
              <small>{anchors}</small>
            </div>
            <div role="group" aria-label={label}>
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={label + ' ' + value + ' 分'}
                  aria-pressed={day.peak?.[key] === value}
                  onClick={() => {
                    if (day.peak?.[key] === value) return
                    if (
                      editDay((draft) => {
                        draft.peak = { ...draft.peak, [key]: value }
                      }, date)
                    )
                      notify(label + ' ' + value + ' 分已保存')
                  }}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="between">
        <Button variant="ghost" className="small" onClick={() => navigate('checkin')}>
          <Camera />
          对照形体照
        </Button>
        {anyGrade ? (
          <Button variant="ghost" className="small" onClick={reset}>
            清除评分
          </Button>
        ) : (
          <small>点选即保存</small>
        )}
      </div>
      {priorOpen && <PreviousEditor close={() => setPriorOpen(false)} date={yesterday} />}
    </Card>
  )
}

import { useState } from 'react'
import { ArrowRight, ChartNoAxesColumn, Pencil } from 'lucide-react'
import { Button, Card, Segments, Title } from '@/ui'
import { useApp } from '@/state'
import { openQuickLog } from '@/state/overlays'
import { fmt, signed } from '@/lib/time'
import { grades, shortDate } from './records'
import type { Angle, Comparison, OpenEditor } from './records'
import s from './checkin.module.css'

function Measurement({
  label,
  unit,
  before,
  after,
  compare,
}: {
  label: string
  unit: string
  before?: number
  after?: number
  compare: boolean
}) {
  const delta = before !== undefined && after !== undefined ? after - before : undefined
  return (
    <div>
      <dt>
        {label}
        {compare && '变化'}
      </dt>
      <dd>
        <span className="figure">{compare ? signed(delta) : fmt(after)}</span>
        <small>{unit}</small>
      </dd>
      {compare && (
        <dd className={s.values}>
          {fmt(before)}
          <ArrowRight aria-label="到" size={13} />
          {fmt(after)}
        </dd>
      )}
    </div>
  )
}

function Grade({ score }: { score: number }) {
  return (
    <span className={s.score}>
      <span aria-hidden="true">
        {[1, 2, 3, 4, 5].map((step) => (
          <i key={step} data-fill={score >= step} />
        ))}
      </span>
      {score}
    </span>
  )
}

function Scores({ earlier, later }: Comparison) {
  return (
    <table className={s.scores} aria-label="主观评分，每项 1 到 5 分">
      <thead>
        <tr>
          <th scope="col">自评</th>
          {earlier && <th scope="col">{shortDate(earlier.date, later.date)}</th>}
          <th scope="col" className="gold">
            {shortDate(later.date, earlier?.date)}
          </th>
          {earlier && <th scope="col">变化</th>}
        </tr>
      </thead>
      <tbody>
        {grades.map(({ key, label }) => {
          const current = later.checkIn[key]
          const change = earlier ? current - earlier.checkIn[key] : 0
          return (
            <tr key={key}>
              <th scope="row">{label}</th>
              {earlier && (
                <td>
                  <Grade score={earlier.checkIn[key]} />
                </td>
              )}
              <td className="gold">
                <Grade score={current} />
              </td>
              {earlier && (
                <td className={change > 0 ? 'gold' : change < 0 ? s.lower : 'muted'}>
                  {change === 0 ? '持平' : signed(change, 0)}
                </td>
              )}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export default function Changes({ pair, edit, angle }: { pair: Comparison; edit: OpenEditor; angle: Angle }) {
  const { date } = useApp()
  const { earlier, later } = pair
  const [selected, select] = useState(later.date)
  const note = earlier && selected === earlier.date ? earlier : later
  const showQuickLog =
    later.date === date && (later.weight === undefined || later.measurements?.waist === undefined)
  return (
    <Card className={s.changes}>
      <Title icon={<ChartNoAxesColumn size={21} />} action={<small>主观评分 · 1 至 5 分</small>}>
        {earlier ? '变化一览' : '记录摘要'}
      </Title>
      <div className={s.summary}>
        <div>
          <dl className={s.measures}>
            <Measurement
              label="晨重"
              unit="kg"
              before={earlier?.weight}
              after={later.weight}
              compare={!!earlier}
            />
            <Measurement
              label="腰围"
              unit="cm"
              before={earlier?.measurements?.waist}
              after={later.measurements?.waist}
              compare={!!earlier}
            />
          </dl>
          {showQuickLog && (
            <Button variant="ghost" className={'small ' + s.quick} onClick={openQuickLog}>
              补录 {shortDate(later.date)} 的晨重或腰围
            </Button>
          )}
          <Scores {...pair} />
        </div>
        <div className={s.notes}>
          <div className="between">
            <h3>形体笔记</h3>
            {earlier && (
              <Segments
                label="切换笔记日期"
                items={[
                  { value: earlier.date, label: shortDate(earlier.date, later.date) },
                  { value: later.date, label: shortDate(later.date, earlier.date) },
                ]}
                value={note.date}
                onChange={select}
              />
            )}
          </div>
          <p key={note.date}>{note.checkIn.notes.trim() || '这一天还没有笔记。'}</p>
          <Button variant="ghost" className="small" onClick={() => edit(note.date, angle)}>
            <Pencil />
            编辑 {shortDate(note.date)} 的笔记与评分
          </Button>
        </div>
      </div>
    </Card>
  )
}

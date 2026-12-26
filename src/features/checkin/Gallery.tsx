import { useState } from 'react'
import {
  Camera,
  ChevronDown,
  ChevronsLeftRight,
  Columns2,
  ImagePlus,
  Maximize2,
  Pencil,
  SquareSplitHorizontal,
} from 'lucide-react'
import { Button, Card, Segments } from '@/ui'
import { useApp } from '@/state'
import { diffDays } from '@/lib/time'
import { Angles, Portrait } from './Photos'
import { shortDate } from './records'
import type { Angle, Comparison, OpenEditor, OpenPreview, RecordDay, Selection } from './records'
import s from './checkin.module.css'

function DateChoice({
  label,
  date,
  dates,
  change,
}: {
  label: string
  date: string
  dates: RecordDay[]
  change: (date: string) => void
}) {
  const selectable = dates.length > 1
  return (
    <div className={s.dateChoice}>
      <span>{label}</span>
      <time dateTime={date}>{date}</time>
      {selectable && (
        <>
          <ChevronDown size={16} />
          <select aria-label={label + '日期'} value={date} onChange={(event) => change(event.target.value)}>
            {dates.map((item) => (
              <option key={item.date} value={item.date}>
                {item.date}
              </option>
            ))}
          </select>
        </>
      )}
    </div>
  )
}

function Frame({
  record,
  angle,
  edit,
  preview,
}: {
  record: RecordDay
  angle: Angle
  edit: OpenEditor
  preview: OpenPreview
}) {
  const photo = record.checkIn.photos[angle]
  if (!photo)
    return (
      <button
        type="button"
        className={s.blankFrame}
        onClick={() => edit(record.date, angle)}
        aria-label={'补充 ' + record.date + ' ' + angle + '照片'}
      >
        <ImagePlus size={24} />
        补充{angle}照
      </button>
    )
  return (
    <button
      type="button"
      className={s.frame}
      onClick={() => preview(record, angle)}
      aria-label={'放大查看 ' + record.date + ' ' + angle + '照片'}
    >
      <Portrait source={photo} label={record.date + ' ' + angle + '形体照'} />
      <span className={s.zoom}>
        <Maximize2 size={15} />
      </span>
    </button>
  )
}

function Overlay({ earlier, later, angle }: { earlier: RecordDay; later: RecordDay; angle: Angle }) {
  const [position, setPosition] = useState(50)
  return (
    <div className={s.slider}>
      <Portrait source={later.checkIn.photos[angle]} label={later.date + ' ' + angle + '形体照'} />
      <div className={s.clip} style={{ clipPath: 'inset(0 ' + (100 - position) + '% 0 0)' }}>
        <Portrait source={earlier.checkIn.photos[angle]} label={earlier.date + ' ' + angle + '形体照'} />
      </div>
      <span aria-hidden="true" className={s.divider} style={{ left: position + '%' }} />
      <span
        aria-hidden="true"
        className={s.grip}
        style={{ left: 'clamp(22px, ' + position + '%, 100% - 22px)' }}
      >
        <ChevronsLeftRight size={22} />
      </span>
      <input
        type="range"
        aria-label={'滑动对比' + angle + '照片'}
        aria-valuetext={
          earlier.date + ' 占 ' + position + '%，' + later.date + ' 占 ' + (100 - position) + '%'
        }
        min="0"
        max="100"
        value={position}
        onChange={(event) => setPosition(event.target.valueAsNumber)}
      />
    </div>
  )
}

const modes = [
  {
    value: 'side',
    label: (
      <span>
        <Columns2 size={16} />
        并排
      </span>
    ),
  },
  {
    value: 'slide',
    label: (
      <span>
        <SquareSplitHorizontal size={16} />
        滑动
      </span>
    ),
  },
] as const

export default function Gallery({
  records,
  pair,
  select,
  angle,
  choose,
  edit,
  preview,
}: {
  records: RecordDay[]
  pair: Comparison
  select: (pair: Selection) => void
  angle: Angle
  choose: (angle: Angle) => void
  edit: OpenEditor
  preview: OpenPreview
}) {
  const { date, day } = useApp()
  const { earlier, later } = pair
  const [mode, setMode] = useState<'side' | 'slide'>('side')
  const both = earlier?.checkIn.photos[angle] && later.checkIn.photos[angle]
  const sliding = both && mode === 'slide'
  const interval = earlier ? '相隔 ' + diffDays(later.date, earlier.date) + ' 天' : ''
  return (
    <Card className={s.gallery}>
      <div className={s.top}>
        {both ? (
          <Segments label="对比方式" items={modes} value={mode} onChange={setMode} />
        ) : (
          <h2>{earlier ? '并排对比' : '形体照片'}</h2>
        )}
        {earlier && <span className={'meta ' + s.interval}>{interval}</span>}
        <Button
          variant="gold"
          onClick={() => edit(date, angle)}
          aria-label={(day.checkIn ? '编辑记录 ' : '记录形体 ') + date}
        >
          {day.checkIn ? <Pencil /> : <Camera />}
          {day.checkIn ? '编辑 ' : '记录 '}
          {shortDate(date)}
        </Button>
      </div>
      <div className={s.stage}>
        <div className={earlier ? s.double : s.single}>
          {earlier && (
            <DateChoice
              label="较早"
              date={earlier.date}
              dates={records.slice(1)}
              change={(earlier) =>
                select({ earlier, later: earlier < later.date ? later.date : records[0].date })
              }
            />
          )}
          <DateChoice
            label={earlier ? '较近' : '记录日'}
            date={later.date}
            dates={records.slice(0, -1)}
            change={(later) => select({ earlier: earlier?.date, later })}
          />
        </div>
        {sliding && earlier ? (
          <Overlay key={earlier.date + later.date + angle} earlier={earlier} later={later} angle={angle} />
        ) : (
          <div className={earlier ? s.double : s.single}>
            {earlier && <Frame record={earlier} angle={angle} edit={edit} preview={preview} />}
            <Frame record={later} angle={angle} edit={edit} preview={preview} />
          </div>
        )}
      </div>
      <Angles
        selected={angle}
        onChange={choose}
        photos={later.checkIn.photos}
        fallback={earlier?.checkIn.photos}
      />
      <p className={'meta ' + s.hint}>
        {earlier && <span className={s.mobileInterval}>{interval} · </span>}
        {!earlier
          ? '再记录一天，就能并排或滑动对比。'
          : !both
            ? '补齐' + angle + '照后可滑动对比。'
            : sliding
              ? '拖动分隔线，左边是较早的照片。'
              : '点照片放大，先确认机位和姿势一致。'}
      </p>
    </Card>
  )
}

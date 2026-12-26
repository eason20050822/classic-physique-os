import { useMemo, useRef, useState } from 'react'
import { CalendarPlus, Camera, History, ImagePlus, LockKeyhole, Pencil, ArrowUp } from 'lucide-react'
import { useApp } from '@/state'
import { demoStart } from '@/data/registry'
import { isoDate, views } from '@/types'
import { Button, Card, Field, Gloss, Modal, Science, Title } from '@/ui'
import { comparison, firstAngle, historyToDate, photoCount, shortDate } from './records'
import type { Angle, Comparison, OpenEditor, OpenPreview, RecordDay, Selection } from './records'
import { Portrait, Preview } from './Photos'
import Gallery from './Gallery'
import Editor from './Editor'
import Changes from './Changes'
import s from './checkin.module.css'

type Panel = { kind: 'date' } | { kind: 'edit' | 'preview'; date: string; angle: Angle }

function RecordDate({ records, edit, close }: { records: RecordDay[]; edit: OpenEditor; close: () => void }) {
  const { date, mode } = useApp()
  const [target, pick] = useState(date)
  const min = mode === 'demo' ? demoStart : '1900-01-01'
  const valid = isoDate.safeParse(target).success && target >= min && target <= date
  const record = valid ? records.find((item) => item.date === target) : undefined
  return (
    <Modal open title="按日期记录" onClose={close}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault()
          if (valid) edit(target, record ? firstAngle({ later: record }) : '正面')
        }}
      >
        <Field label="记录日期" hint={'可补记到 ' + date + '。要记录之后的日期，请先调整页顶日历。'}>
          <input
            type="date"
            required
            aria-label="记录日期"
            min={min}
            max={date}
            value={target}
            onChange={(event) => pick(event.target.value)}
          />
        </Field>
        {!valid && (
          <p className="negative" role="alert">
            请选择 {min} 至 {date} 之间的日期。
          </p>
        )}
        {record && <p>这一天已有记录，可继续修改照片、评分和笔记。</p>}
        <Button variant="gold" type="submit" disabled={!valid}>
          {record ? <Pencil /> : <Camera />}
          {record ? '编辑当日记录' : '开始记录'}
        </Button>
      </form>
    </Modal>
  )
}

function FirstRecord({ edit }: { edit: OpenEditor }) {
  const { date } = useApp()
  return (
    <Card>
      <Title
        icon={<Camera size={21} />}
        sub="固定机位和光线，先拍一张正面照。也可以先记录自评。"
        action={
          <Button variant="gold" onClick={() => edit(date, '正面')}>
            记录 {shortDate(date)}
          </Button>
        }
      >
        第一组形体照
      </Title>
      <div className={s.empty}>
        {views.map((angle) => (
          <button type="button" className={s.blankFrame} key={angle} onClick={() => edit(date, angle)}>
            <ImagePlus size={24} />
            {angle}
          </button>
        ))}
      </div>
    </Card>
  )
}

function Wall({
  records,
  pair,
  edit,
  preview,
  compare,
  pickDate,
}: {
  records: RecordDay[]
  pair?: Comparison
  edit: OpenEditor
  preview: OpenPreview
  compare: (selection: Selection) => void
  pickDate: () => void
}) {
  const { date } = useApp()
  const [limit, expand] = useState(6)
  return (
    <Card>
      <Title
        icon={<History size={20} />}
        sub={'截至 ' + date + ' · ' + records.length + ' 次'}
        action={
          <Button variant="outline" onClick={pickDate}>
            <CalendarPlus />
            按日期记录
          </Button>
        }
      >
        记录墙
      </Title>
      {records.length ? (
        <div className={s.wall}>
          {records.slice(0, limit).map((item, index) => {
            const { date: day, checkIn } = item
            const role = day === pair?.earlier?.date ? '较早' : day === pair?.later.date ? '较近' : ''
            return (
              <article className={s.record} key={day}>
                <div className="between">
                  <h3>
                    <time dateTime={day}>{day}</time>
                  </h3>
                  <Button
                    variant="ghost"
                    className="small"
                    onClick={() => edit(day, firstAngle({ later: item }))}
                    aria-label={'编辑 ' + day + ' 形体记录'}
                  >
                    <Pencil />
                    编辑
                  </Button>
                </div>
                <div className={s.strip}>
                  {views.map((angle) => {
                    const source = checkIn.photos[angle]
                    return (
                      <button
                        key={angle}
                        type="button"
                        aria-label={(source ? '查看 ' : '补充 ') + day + ' ' + angle}
                        onClick={() => (source ? preview(item, angle) : edit(day, angle))}
                      >
                        <Portrait source={source} />
                        {angle}
                      </button>
                    )
                  })}
                </div>
                <div className="between">
                  <small>
                    {photoCount(checkIn)} / 4 个角度
                    {pair?.earlier && role && <span className="gold"> · {role}</span>}
                  </small>
                  {records.length > 1 && (
                    <Button
                      variant="ghost"
                      className="small"
                      onClick={() =>
                        compare({ earlier: index ? day : records[1].date, later: records[0].date })
                      }
                    >
                      {index ? '与最新对比' : '对比上次'}
                      <ArrowUp />
                    </Button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <p className="muted">还没有形体记录。保存两个不同日期的记录后，就能在这里比较变化。</p>
      )}
      {records.length > limit && (
        <Button className={s.more} onClick={() => expand(limit + 6)}>
          查看更多记录
        </Button>
      )}
      <div className={s.guide}>
        <p className="meta">
          <LockKeyhole size={15} />
          <span>照片只存本机。换设备前，请在个人设置中导出带照片的 JSON 备份。</span>
        </p>
        <Science label="怎样拍得更可比">
          <Gloss>
            每次用同一焦段和相机高度，在地面标好脚位，尽量固定拍摄时间、光线和距离。拍真空腹时也用同样的手位。把是否刚训练过写进笔记，避免把不同姿势或泵感造成的差别当成长期变化。
          </Gloss>
        </Science>
      </div>
    </Card>
  )
}

export default function CheckInPage() {
  const { date, profile } = useApp()
  const records = useMemo(() => historyToDate(profile.days, date), [profile.days, date])
  const [selection, select] = useState<Selection>({})
  const pair = comparison(records, selection)
  const [angle, choose] = useState<Angle>(() => firstAngle(pair))
  const [panel, open] = useState<Panel>()
  const board = useRef<HTMLDivElement>(null)
  const edit: OpenEditor = (date, angle) => open({ kind: 'edit', date, angle })
  const preview: OpenPreview = (item, angle) => open({ kind: 'preview', date: item.date, angle })
  const record = panel?.kind === 'preview' ? records.find((item) => item.date === panel.date) : undefined
  const close = () => open(undefined)

  function showPair(dates: Selection) {
    select(dates)
    requestAnimationFrame(() => {
      const node = board.current
      if (node && node.getBoundingClientRect().top < 0) node.scrollIntoView({ block: 'start' })
      node?.focus({ preventScroll: true })
    })
  }

  return (
    <div className={'stack ' + s.page}>
      <div ref={board} className={s.board} tabIndex={-1} role="region" aria-label="形体照片和自评">
        {pair ? (
          <div className={s.comparison}>
            <Gallery
              records={records}
              pair={pair}
              select={select}
              angle={angle}
              choose={choose}
              edit={edit}
              preview={preview}
            />
            <Changes pair={pair} key={pair.earlier?.date + pair.later.date} edit={edit} angle={angle} />
          </div>
        ) : (
          <FirstRecord edit={edit} />
        )}
      </div>
      <Wall
        records={records}
        pair={pair}
        edit={edit}
        preview={preview}
        compare={showPair}
        pickDate={() => open({ kind: 'date' })}
      />
      {panel?.kind === 'date' && <RecordDate records={records} edit={edit} close={close} />}
      {panel?.kind === 'preview' && record && (
        <Preview record={record} initial={panel.angle} edit={edit} close={close} />
      )}
      {panel?.kind === 'edit' && (
        <Editor
          key={panel.date}
          date={panel.date}
          initial={panel.angle}
          close={close}
          finish={(operation, view) => {
            close()
            if (operation === 'delete') {
              showPair({})
              return
            }
            choose(view)
            const samePair = panel.date === pair?.earlier?.date || panel.date === pair?.later.date
            showPair(samePair ? selection : { later: panel.date })
          }}
        />
      )}
    </div>
  )
}

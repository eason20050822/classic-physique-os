import { useState } from 'react'
import { CalendarDays, ChartLine, ChevronDown, NotebookPen, Pencil } from 'lucide-react'
import { labFlags, markers } from '@/data/health'
import { setDate, useApp } from '@/state'
import { labKeys } from '@/types'
import type { Day, LabKey } from '@/types'
import { Button, Card, Gloss, Segments, Title } from '@/ui'
import { groups, rangeLabel } from './records'
import type { EditTarget } from './records'
import s from './health.module.css'

type Props = {
  records: Day[]
  report: Day
  metric: LabKey
  choose: (key: LabKey) => void
  show: (key: LabKey, date: string) => void
  pick: (date: string) => void
  edit: (target: EditTarget) => void
}

function Notes({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const long = text.length > 90 || text.split('\n').length > 3
  return (
    <div className={s.notes}>
      <div className="between">
        <strong>
          <NotebookPen size={16} />
          采样备注
        </strong>
        {long && (
          <Button className="small" variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? '收起' : '展开'}
            <ChevronDown className={open ? s.flip : ''} />
          </Button>
        )}
      </div>
      <p className={long && !open ? s.clip : ''}>{text}</p>
    </div>
  )
}

export default function Report({ records, report, metric, choose, show, pick, edit }: Props) {
  const { profile, date } = useApp()
  const flags = labFlags(report, profile.person.sex)
  const count = labKeys.filter((k) => report.health?.[k] !== undefined).length
  const bounds = labKeys.some((k) => rangeLabel(report.labRanges?.[k]))
  const group = markers[metric].group
  const keys = labKeys.filter((k) => markers[k].group === group)
  const flagged = flags.filter((flag) => keys.includes(flag.key))
  const existing = records.some((record) => record.date === report.date)
  const sub = count
    ? '实测 ' + count + ' 项'
    : bounds
      ? '已填参考区间'
      : report.health?.notes
        ? '仅有备注'
        : '尚未录入'

  return (
    <Card className={s.report}>
      <Title
        icon={<CalendarDays size={20} />}
        action={
          records.length > 1 ? (
            <select
              className={s.dates}
              aria-label="记录日"
              value={report.date}
              onChange={(e) => pick(e.target.value)}
            >
              {records
                .slice()
                .reverse()
                .map((item) => (
                  <option key={item.date} value={item.date}>
                    {item.date}
                  </option>
                ))}
            </select>
          ) : (
            <time className={s.date} dateTime={report.date}>
              {report.date}
            </time>
          )
        }
      >
        记录日
      </Title>
      <div className="between">
        <p className="meta">
          {sub}
          {flags.length > 0 && (
            <span className={flags.some((f) => f.urgent) ? 'negative' : 'gold'}>
              {' '}
              · {flags.length} 项需复核
            </span>
          )}
        </p>
        {existing && report.date !== date && (
          <button
            type="button"
            className={s.dayLink}
            onClick={() => {
              if (setDate(report.date)) window.scrollTo({ top: 0, behavior: 'instant' })
            }}
          >
            回看这一天
          </button>
        )}
      </div>
      <Segments
        label="指标分组"
        value={group}
        items={groups.map(({ name, keys }) => {
          const pending = flags.filter((f) => keys.includes(f.key))
          return {
            value: name,
            label: (
              <>
                {name}
                {pending.length > 0 && (
                  <span className={pending.some((f) => f.urgent) ? 'negative' : 'gold'}> !</span>
                )}
              </>
            ),
          }
        })}
        onChange={(name) => {
          const group = groups.find((item) => item.name === name)
          if (!group) return
          const first =
            group.keys.find((k) => flags.some((f) => f.key === k)) ??
            group.keys.find((k) => report.health?.[k] !== undefined) ??
            group.keys[0]
          choose(first)
        }}
      />
      <div className={s.rows}>
        {keys.map((key) => {
          const value = report.health?.[key]
          const { name, unit } = markers[key]
          const range = rangeLabel(report.labRanges?.[key])
          const flag = flags.find((item) => item.key === key)
          const label = flag?.urgent ? '紧急提醒' : flag ? '需复核' : ''
          return (
            <button
              type="button"
              key={key}
              className={s.row}
              aria-pressed={metric === key}
              aria-label={
                name +
                '，' +
                (value === undefined ? '未录入' : value + ' ' + unit) +
                (range ? '，参考区间 ' + range : '') +
                (label ? '，' + label : '') +
                '，查看趋势'
              }
              onClick={() => show(key, report.date)}
            >
              <span className={s.name}>
                {name}
                {range && <small>参考 {range}</small>}
                {label && <small className={flag?.urgent ? 'negative' : 'gold'}>{label}</small>}
              </span>
              <span className={s.result}>
                <b>{value ?? '—'}</b>
                <small>{unit}</small>
              </span>
              <ChartLine size={16} />
            </button>
          )
        })}
      </div>
      {flagged.length > 0 && (
        <div className={s.flags}>
          {[...new Set(flagged.map((f) => f.message))].map((message) => (
            <p
              key={message}
              className={flagged.some((f) => f.message === message && f.urgent) ? 'negative' : 'gold'}
            >
              <Gloss>{message}</Gloss>
            </p>
          ))}
        </div>
      )}
      {report.health?.notes && <Notes key={report.date} text={report.health.notes} />}
      <div className={s.edit}>
        <Button onClick={() => edit({ date: report.date, key: metric })}>
          <Pencil />
          {existing ? '编辑记录' : '填写读数'}与参考区间
        </Button>
      </div>
    </Card>
  )
}

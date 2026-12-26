import { useMemo, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { ChartNoAxesCombined, ChevronLeft, ChevronRight, Info, Pencil } from 'lucide-react'
import { labFlags, markers } from '@/data/health'
import { clamp } from '@/lib/time'
import { useApp } from '@/state'
import { labKeys } from '@/types'
import type { Day, LabKey } from '@/types'
import { Button, Card, Empty, Gloss, Segments, Title } from '@/ui'
import { groups, rangeLabel } from './records'
import type { EditTarget } from './records'
import { change, plotSeries, samples, windows } from './historySeries'
import type { Sample, WindowKey } from './historySeries'
import s from './trend.module.css'

type Props = {
  records: Day[]
  metric: LabKey
  choose: (key: LabKey) => void
  period: WindowKey
  setPeriod: (id: WindowKey) => void
  since?: string
  selected?: string
  pick: (date: string) => void
  edit: (target: EditTarget) => void
}

function Plot({
  data,
  metric,
  since,
  selected,
  pick,
  edit,
}: Pick<Props, 'metric' | 'selected' | 'pick' | 'edit'> & { data: Sample[]; since: string }) {
  const { profile, date } = useApp()
  const { name, unit } = markers[metric]
  const [hover, setHover] = useState<number>()
  const { points, dates, ticks, solid, dashed } = useMemo(
    () => plotSeries(data, since, date),
    [data, since, date],
  )
  const last = points.length - 1
  const current = data.findIndex((sample) => sample.day.date === selected)
  const cursor = current < 0 ? last : current
  const index = hover !== undefined && hover <= last ? hover : cursor
  const { day, value } = data[index]
  const point = points[index]
  const previous = data[index - 1]
  const flag = labFlags(day, profile.person.sex).find((f) => f.key === metric)
  const bounds = rangeLabel(day.labRanges?.[metric])
  const description =
    day.date +
    '，' +
    name +
    ' ' +
    value +
    ' ' +
    unit +
    (flag ? (flag.urgent ? '，紧急提醒' : '，需复核') : '')
  function locate(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    const x = box.width ? (100 * (e.clientX - box.left)) / box.width : 50
    // A chart spanning multiple years can contain closely spaced visits.
    // Match the cursor to a real reading, never interpolate a laboratory value.
    let left = 0,
      right = last
    while (left < right) {
      const mid = Math.floor((left + right) / 2)
      if (x < (points[mid].left + points[mid + 1].left) / 2) right = mid
      else left = mid + 1
    }
    return left
  }
  function pin(index: number) {
    setHover(undefined)
    const next = data[clamp(index, 0, last)].day.date
    if (next !== selected) pick(next)
  }
  function keyDown(e: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = {
      ArrowLeft: cursor - 1,
      ArrowDown: cursor - 1,
      ArrowRight: cursor + 1,
      ArrowUp: cursor + 1,
      Home: 0,
      End: last,
      PageDown: cursor - 5,
      PageUp: cursor + 5,
      Escape: last,
    }
    if (!Object.hasOwn(moves, e.key)) return
    e.preventDefault()
    pin(moves[e.key])
  }

  return (
    <>
      <div className={s.reading}>
        <div>
          <time dateTime={day.date}>{day.date}</time>
          <div className={s.value}>
            <strong className="figure">{value}</strong>
            <span>{unit}</span>
          </div>
        </div>
        <div className={s.change}>
          {previous ? (
            <>
              <small>较 {previous.day.date}</small>
              <b>
                {change(value, previous.value)}
                {value !== previous.value && ' ' + unit}
              </b>
            </>
          ) : (
            <small>时段内首次记录</small>
          )}
        </div>
      </div>
      <div className={s.chart}>
        <div className={s.axes} aria-hidden="true">
          {ticks.map((tick, i) => (
            <span key={i} style={{ top: i * 25 + '%' }}>
              {tick}
            </span>
          ))}
          {dates.map(({ date, left }, i) => (
            <time
              key={date}
              style={{ left: left + '%' }}
              className={i > 0 && i < dates.length - 1 && i !== (dates.length - 1) / 2 ? s.minor : ''}
            >
              {date.slice(5).replace('-', '/')}
            </time>
          ))}
        </div>
        <div
          tabIndex={0}
          role="slider"
          className={s.plot}
          aria-label={name + '趋势，左右方向键切换记录日'}
          aria-valuemin={1}
          aria-valuemax={data.length}
          aria-valuenow={index + 1}
          aria-valuetext={description}
          onKeyDown={keyDown}
          onPointerDown={(e) => {
            e.currentTarget.focus({ preventScroll: true })
            pin(locate(e))
          }}
          onPointerMove={(e) => {
            if (e.buttons || e.pointerType === 'touch') pin(locate(e))
            else setHover(locate(e))
          }}
          onPointerCancel={() => setHover(undefined)}
          onPointerLeave={() => setHover(undefined)}
          onBlur={() => setHover(undefined)}
        >
          <svg
            width="100%"
            height="100%"
            role="img"
            aria-label={
              name + '，单位 ' + unit + '，' + since + ' 至 ' + date + ' 实测 ' + data.length + ' 次'
            }
          >
            {ticks.map((_, i) => (
              <line key={i} x1={0} x2="100%" y1={i * 25 + '%'} y2={i * 25 + '%'} stroke="var(--border)" />
            ))}
            <line
              x1={point.left + '%'}
              x2={point.left + '%'}
              y2="100%"
              stroke="currentColor"
              strokeDasharray="3 5"
              opacity=".6"
            />
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              width="100%"
              height="100%"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            >
              {solid && <path vectorEffect="non-scaling-stroke" d={solid} />}
              {dashed && (
                <path vectorEffect="non-scaling-stroke" d={dashed} strokeDasharray="7 5" opacity=".85" />
              )}
            </svg>
            {points.map(
              (p, i) =>
                (points.length <= 45 || i === 0 || i === last) && (
                  <circle
                    key={i}
                    cx={p.left + '%'}
                    cy={p.top + '%'}
                    r="4.4"
                    fill="currentColor"
                    stroke="var(--panel)"
                    strokeWidth="1.6"
                  />
                ),
            )}
            <circle cx={point.left + '%'} cy={point.top + '%'} r="11" fill="currentColor" opacity=".17" />
            <circle
              cx={point.left + '%'}
              cy={point.top + '%'}
              r="5.3"
              fill="currentColor"
              stroke="var(--panel)"
              strokeWidth="2"
            />
          </svg>
        </div>
      </div>
      <div className={s.controls}>
        <div className={s.steps}>
          <Button
            className="square"
            aria-label="上一条读数"
            disabled={cursor === 0}
            onClick={() => pin(cursor - 1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            className="square"
            aria-label="下一条读数"
            disabled={cursor === last}
            onClick={() => pin(cursor + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
        <div className={s.legend}>
          <span>实测 {data.length} 次</span>
          {dashed && <span>跨未测日</span>}
        </div>
        <Button
          variant="outline"
          className="small"
          onClick={() => edit({ date: data[cursor].day.date, key: metric })}
        >
          <Pencil />
          编辑 {data[cursor].day.date.slice(5).replace('-', '/')}
        </Button>
      </div>
      {bounds && (
        <p className={s.limit}>
          该次报告参考区间 {bounds} {unit}
        </p>
      )}
      {flag && (
        <p className={(flag.urgent ? 'negative ' : 'gold ') + s.warning}>
          {day.date} · {flag.urgent ? '紧急提醒' : '需复核'}，点选读数可查看该日详情。
        </p>
      )}
      {!last && <p className="meta">时段内只有一次实测，增加记录后就能比较变化。</p>}
    </>
  )
}

export default function Trend({
  records,
  metric,
  choose,
  period,
  setPeriod,
  since,
  selected,
  pick,
  edit,
}: Props) {
  const { date } = useApp()
  const data = useMemo(() => samples(records, metric, since), [records, metric, since])
  const start = since ?? data[0]?.day.date
  const { name, note } = markers[metric]
  const older = !data.length && records.some((d) => d.health?.[metric] !== undefined)
  return (
    <Card className={s.card}>
      <Title
        icon={<ChartNoAxesCombined size={20} />}
        action={
          <select
            className={s.select}
            aria-label="趋势指标"
            value={metric}
            onChange={(e) => {
              const key = labKeys.find((item) => item === e.target.value)
              if (key) choose(key)
            }}
          >
            {groups.map((group) => (
              <optgroup key={group.name} label={group.name}>
                {group.keys.map((key) => (
                  <option key={key} value={key}>
                    {markers[key].name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        }
      >
        指标趋势
      </Title>
      <div className={s.period}>
        <Segments label="趋势时段" value={period} items={windows} onChange={setPeriod} />
        {start && (
          <small>
            {start} 至 {date}
          </small>
        )}
      </div>
      {data.length ? (
        <Plot
          key={metric + period}
          data={data}
          metric={metric}
          since={start}
          selected={selected}
          pick={pick}
          edit={edit}
        />
      ) : (
        <Empty
          action={
            older ? (
              <Button variant="outline" onClick={() => setPeriod('all')}>
                查看全部时段
              </Button>
            ) : (
              <Button variant="outline" onClick={() => edit({ date, key: metric })}>
                记录{name}
              </Button>
            )
          }
        >
          {older ? '所选时段暂无' : '还没有'}
          {name}读数。
        </Empty>
      )}
      <div className={s.tip}>
        <Info size={17} />
        <p>
          <Gloss>{note}</Gloss>
        </p>
      </div>
    </Card>
  )
}

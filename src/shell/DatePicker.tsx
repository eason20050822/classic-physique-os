import { useMemo, useState } from 'react'
import { CalendarCheck, ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react'
import { demoStart, demoShow, demoDate } from '@/data/registry'
import { seasonTimeline } from '@/data/season-plan'
import { addDays, clamp, diffDays, today, fmt } from '@/lib/time'
import { useApp, setDate } from '@/state'
import { Button, Modal, Tag } from '@/ui'
import s from './tools.module.css'

export default function DatePicker({ close }: { close: () => void }) {
  const { date, profile, mode, brain } = useApp()
  const demo = mode === 'demo'
  const [month, change] = useState(date.slice(0, 7))
  const min = demo ? demoStart : '1900-01-01',
    max = demo ? demoShow : '2200-12-31'
  const anchor = month + '-01'
  const prev = addDays(anchor, -1).slice(0, 7)
  const next = addDays(anchor, 31).slice(0, 7)
  const start = addDays(anchor, -((new Date(anchor).getUTCDay() + 6) % 7))
  const count = Math.ceil(diffDays(next + '-01', start) / 7) * 7
  const logs = useMemo(() => new Map(profile.days.map((d) => [d.date, d])), [profile])
  const weeks = useMemo(() => (demo ? seasonTimeline(profile) : []), [demo, profile])
  const [selected, select] = useState(clamp(Math.floor(diffDays(date, profile.person.start) / 7), 0, 15))
  const week = weeks[selected]
  function go(d: string) {
    if (d >= min && d <= max && setDate(d)) close()
  }
  const marks = demo
    ? [
        [demoStart, '起点'],
        ['2026-10-10', '平台期'],
        [demoDate, '第 12 周'],
        [addDays(demoShow, -7), '巅峰周'],
        [demoShow, '比赛日'],
      ]
    : [
        [profile.person.start, '建档日'],
        [today(), '今天'],
        ...(profile.person.goal === '备赛' ? [[profile.person.show, '比赛日']] : []),
      ]
  return (
    <Modal open wide={demo} title={demo ? '回放备赛日历' : '选择记录日期'} onClose={close}>
      <div className="stack">
        <div className="between">
          <span className="row">
            <CalendarCheck size={18} className="gold" />
            {date}
            <Tag>{brain.phase}</Tag>
          </span>
          <small>{demo ? '模拟档案 · 点击日期查看当天状态' : '修改只应用于选定日期'}</small>
        </div>
        <div className={demo ? s.calendarGrid : 'stack'}>
          <div className="stack">
            <div className="between">
              <Button
                className="square"
                variant="soft"
                aria-label="上个月"
                disabled={month <= min.slice(0, 7)}
                onClick={() => change(prev)}
              >
                <ChevronLeft />
              </Button>
              <strong>
                {month.slice(0, 4)} 年 {+month.slice(5)} 月
              </strong>
              <Button
                className="square"
                variant="soft"
                aria-label="下个月"
                disabled={month >= max.slice(0, 7)}
                onClick={() => change(next)}
              >
                <ChevronRight />
              </Button>
            </div>
            <div className={s.calendar}>
              {[...'一二三四五六日'].map((i) => (
                <small key={i}>{i}</small>
              ))}
              {Array.from({ length: count }, (_, i) => {
                const d = addDays(start, i),
                  log = logs.get(d)
                return (
                  <button
                    key={d}
                    disabled={d < min || d > max}
                    aria-label={d + (log?.checkIn ? ' 有形体记录' : '')}
                    aria-pressed={d === date}
                    data-other={!d.startsWith(month)}
                    onClick={() => go(d)}
                  >
                    {+d.slice(-2)}
                    {log && <i className={log.checkIn ? s.mark : s.record} />}
                  </button>
                )
              })}
            </div>
            <div className="row">
              <small className={s.legend}>
                <i className={s.record} />
                已记录
              </small>
              <small className={s.legend}>
                <i className={s.mark} />
                有形体对比
              </small>
            </div>
            {!demo && <Manual date={date} go={go} />}
          </div>
          {demo && week && (
            <div className={s.weeks}>
              <div className="between">
                <h3>16 周赛程</h3>
                <small>查看周计划与整周数据</small>
              </div>
              <div className={s.rail}>
                {weeks.map((w, i) => (
                  <button
                    key={w.start}
                    aria-label={'查看第 ' + (i + 1) + ' 周'}
                    aria-pressed={i === selected}
                    onClick={() => {
                      select(i)
                      change(w.start.slice(0, 7))
                    }}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              <div className="between">
                <h3 className="gold">{week.name}</h3>
                <small>
                  {week.start.slice(5)} 至 {week.end.slice(5)}
                </small>
              </div>
              <p>{week.task}</p>
              <p className="meta">{week.check}</p>
              <div className="meta">
                均重 {fmt(week.avg, 2)} kg · {week.sets} 有效组 · 平均睡眠 {fmt(week.sleep)} h
              </div>
              <Button variant="outline" onClick={() => go(week.start)}>
                进入第 {selected + 1} 周 <ArrowRight />
              </Button>
            </div>
          )}
        </div>
        <div className="row">
          {marks.map(([day, label]) => (
            <Button
              key={label}
              className="small"
              variant={day === date ? 'outline' : 'soft'}
              onClick={() => go(day)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
    </Modal>
  )
}
function Manual({ date, go }: { date: string; go: (d: string) => void }) {
  const [d, pick] = useState(date)
  return (
    <form
      className={s.manual}
      onSubmit={(e) => {
        e.preventDefault()
        go(d)
      }}
    >
      <input
        type="date"
        aria-label="跳转日期"
        required
        value={d}
        onChange={(e) => pick(e.target.value)}
        min="1900-01-01"
        max="2200-12-31"
      />
      <Button type="submit" variant="outline">
        跳转
      </Button>
    </form>
  )
}

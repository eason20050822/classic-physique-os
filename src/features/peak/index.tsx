import { CalendarDays, CalendarRange, ChevronDown, ClipboardCheck, PersonStanding, Wind } from 'lucide-react'
import { navigate, useApp } from '@/state'
import { openCalendar } from '@/state/overlays'
import { Insight, Segments } from '@/ui'
import { shortDate } from './records'
import Week from './Week'
import Poses from './Poses'
import Vacuum from './Vacuum'
import Stage from './Stage'
import s from './peak.module.css'

const sections = [
  {
    value: 'week',
    label: (
      <>
        <CalendarRange size={17} />
        八日规划
      </>
    ),
  },
  {
    value: 'poses',
    label: (
      <>
        <PersonStanding size={17} />
        规定造型
      </>
    ),
  },
  {
    value: 'vacuum',
    label: (
      <>
        <Wind size={17} />
        真空腹
      </>
    ),
  },
  {
    value: 'stage',
    label: (
      <>
        <ClipboardCheck size={17} />
        上台清单
      </>
    ),
  },
] as const

function Pause() {
  const { brain } = useApp()
  if (!brain.pause) return null
  const warnings = brain.alerts.filter((a) => ['bp', 'glucose', 'stage-review'].includes(a.key))
  const fallback = brain.alerts.find((a) => a.key === 'deload')
  if (!warnings.length && fallback) warnings.push(fallback)
  return (
    <section role="alert" className={s.pause}>
      <h2>暂停训练和排练，先核对当日状态</h2>
      {warnings.map((advice) => (
        <Insight key={advice.key} advice={advice} link={advice.to !== 'peak'} />
      ))}
    </section>
  )
}

export default function Peak() {
  const { lib, param, profile, date, brain } = useApp()
  const pose = lib.poses.find((item) => item.id === param)
  const active = pose ? 'poses' : param === 'vacuum' || param === 'stage' ? param : 'week'
  const contest = profile.person.goal === '备赛'
  const label = contest ? '比赛' : '参考日'
  const time =
    brain.daysLeft > 0
      ? '距' + label + ' ' + brain.daysLeft + ' 天'
      : brain.daysLeft < 0
        ? label + '已过 ' + Math.abs(brain.daysLeft) + ' 天'
        : contest
          ? '比赛日'
          : '参考日当天'
  return (
    <div className={'stack ' + s.peak}>
      <div className={s.bar}>
        <Segments
          label="巅峰与造型分区"
          value={active}
          items={sections}
          onChange={(next) => {
            if (active !== next)
              navigate('peak', next === 'week' ? '' : next === 'poses' ? lib.poses[0].id : next)
          }}
        />
        <button
          type="button"
          className={s.calendar}
          onClick={openCalendar}
          aria-label={'打开日历，当前日期 ' + date + '，' + time}
        >
          <CalendarDays size={16} />
          {active === 'week' ? time + ' · ' + shortDate(profile.person.show) : '记录日期 · ' + date}
          <ChevronDown size={15} />
        </button>
      </div>
      <Pause />
      {pose ? (
        <Poses pose={pose} />
      ) : active === 'vacuum' ? (
        <Vacuum />
      ) : active === 'stage' ? (
        <Stage />
      ) : (
        <Week />
      )}
    </div>
  )
}

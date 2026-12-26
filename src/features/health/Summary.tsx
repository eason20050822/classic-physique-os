import {
  Activity,
  ArrowUpRight,
  ChevronRight,
  Droplet,
  HeartPulse,
  Plus,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { labFlags, markers } from '@/data/health'
import { navigate, useApp } from '@/state'
import type { Day, LabKey } from '@/types'
import { Button, Card, Gloss, Insight, Title } from '@/ui'
import type { EditTarget } from './records'
import s from './health.module.css'

const vitals = [
  { key: 'sbp', name: '血压', icon: HeartPulse, tone: 'gold' },
  { key: 'rhr', name: '静息心率', icon: Activity, tone: 'green' },
  { key: 'glucose', name: '空腹血糖', icon: Droplet, tone: 'blue' },
] as const

export function Alerts() {
  const { brain, day, profile } = useApp()
  const urgent = labFlags(day, profile.person.sex).filter((flag) => flag.urgent)
  const review = brain.alerts.find((a) => a.key === 'lab-review')
  return (
    <>
      {urgent.length > 0 && (
        <section role="alert" className={'panel ' + s.alert}>
          <h2>
            <ShieldAlert size={21} />
            暂停训练 · {day.date}
          </h2>
          {[...new Set(urgent.map((flag) => flag.message))].map((message) => (
            <div key={message}>
              <strong>
                {urgent
                  .filter((flag) => flag.message === message)
                  .map(({ key }) => markers[key].name + ' ' + day.health?.[key] + ' ' + markers[key].unit)
                  .join(' · ')}
              </strong>
              <p>
                <Gloss>{message}</Gloss>
              </p>
            </div>
          ))}
        </section>
      )}
      {review && <Insight advice={review} />}
    </>
  )
}

type SummaryProps = {
  records: Day[]
  edit: (target: EditTarget) => void
  show: (key: LabKey, date: string) => void
  metric: LabKey
}

export default function Summary({ records, edit, show, metric }: SummaryProps) {
  const { date, profile, brain } = useApp()
  const recorded = records.some((r) => r.date === date)
  const missing = brain.confidence === '待记录' && !brain.pause
  return (
    <Card className={s.summary}>
      <Title
        icon={<HeartPulse size={21} />}
        sub={'截至 ' + date + (records.length ? ' · ' + records.length + ' 个记录日' : '')}
        action={
          <Button variant="gold" onClick={() => edit({ date, key: metric })}>
            <Plus />
            {recorded ? '更新指标' : '记录指标'}
          </Button>
        }
      >
        {records.length ? '最近读数' : '记录第一组读数'}
      </Title>
      {!records.length && (
        <p className={s.first}>先记手边的血压或静息心率。有化验单时，再按报告填写实测值和参考区间。</p>
      )}
      <div className={s.vitals}>
        {vitals.map(({ key, name, icon: Icon, tone }) => {
          const keys: LabKey[] = key === 'sbp' ? ['sbp', 'dbp'] : [key]
          const day = records.findLast((d) => keys.some((k) => d.health?.[k] !== undefined))
          const relevant = day
            ? labFlags(day, profile.person.sex).filter((flag) => keys.includes(flag.key))
            : []
          const urgent = relevant.find((flag) => flag.urgent)
          const target =
            urgent?.key ?? relevant[0]?.key ?? keys.find((k) => day?.health?.[k] !== undefined) ?? key
          const value = day ? keys.map((id) => day.health?.[id] ?? '—').join('/') : '—'
          const status = urgent ? '紧急提醒' : relevant.length ? '需复核' : ''
          return (
            <button
              type="button"
              key={key}
              className={s.stat + ' tone-' + (urgent ? 'red' : tone)}
              onClick={() => (day ? show(target, day.date) : edit({ date, key }))}
              title={day ? '查看' + markers[target].name + '趋势' : '记录' + name}
            >
              <span className={s.heading}>
                <Icon size={17} />
                {name}
                <ArrowUpRight size={15} />
              </span>
              <span className={s.value}>
                <b className="figure">{value}</b>
                {day && <span>{markers[key].unit}</span>}
              </span>
              <small>
                {day?.date ?? '未记录'}
                {status && <span className={urgent ? 'negative' : 'gold'}> · {status}</span>}
              </small>
            </button>
          )
        })}
        <button
          type="button"
          className={s.stat + ' tone-' + (brain.pause ? 'red' : 'gold')}
          onClick={() => navigate('recovery')}
          title="查看恢复监测"
        >
          <span className={s.heading}>
            <ShieldCheck size={17} />
            战备指数
            <ChevronRight size={15} />
          </span>
          <span className={s.value}>
            <b className="figure">{missing ? '—' : brain.readiness}</b>
            {!missing && <span>/ 100</span>}
          </span>
          <small className={brain.pause ? 'negative' : ''}>
            {missing ? '去记录恢复' : brain.readinessText}
          </small>
        </button>
      </div>
    </Card>
  )
}

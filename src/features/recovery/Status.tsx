import { useState } from 'react'
import { Activity, ChevronRight, Moon, PenLine, ShieldAlert } from 'lucide-react'
import { evidence } from '@/data/evidence'
import { dayLabel, fmt } from '@/lib/time'
import { navigate, useApp } from '@/state'
import type { Brain, Day } from '@/types'
import { Button, Card, Gloss, Science, Title } from '@/ui'
import { ratings, shortDate } from './model'
import s from './recovery.module.css'

const readinessMethod = evidence.find((e) => e.title === '战备指数与减载提醒')

export function StopNotice() {
  const { brain } = useApp()
  if (!brain.pause) return null
  const red = brain.alerts.filter((a) => a.tone === 'red')
  const warnings = red.length ? red : brain.alerts.filter((a) => a.key === 'deload')
  const health = red.some((a) => a.to === 'health')
  return (
    <section role="alert" className={'panel ' + s.stop}>
      <div className="between">
        <h2>
          <ShieldAlert size={21} />
          暂停训练
        </h2>
        {health && (
          <Button variant="danger" onClick={() => navigate('health')}>
            核对健康读数
            <ChevronRight />
          </Button>
        )}
      </div>
      {warnings.map((a) => (
        <article key={a.key}>
          <h3>{a.title}</h3>
          <p>
            <Gloss>{a.simple}</Gloss>
          </p>
          {a.key === 'stage-review' && (
            <Button variant="outline" onClick={() => navigate('peak')}>
              核对巅峰周记录
            </Button>
          )}
          <Science>
            <Gloss>{a.science}</Gloss>
          </Science>
        </article>
      ))}
    </section>
  )
}

function dailyAdvice(brain: Brain, before: boolean) {
  if (brain.pause) return '先处理上方提醒，今天不加练，也不做动作替换。'
  if (before) return '计划还没开始，先记下睡眠和身体感受。'
  const messageFor = (key: string) => brain.alerts.find((a) => a.key === key)?.simple
  if (brain.dayType === '休息')
    return brain.deload
      ? '今天按计划休息。下一次训练前先复查疲劳和不适，必要时减载。'
      : '今天留给恢复，照常吃饭，明早再看看睡眠和关节感受。'
  for (const key of ['lab-review', 'deload', 'joint', 'check', 'fast', 'performance', 'stage']) {
    const message = messageFor(key)
    if (message) return message
  }
  if (brain.confidence !== '充足') return '先补齐睡眠和关节感受，今天先别加重量。'
  return messageFor('steady') ?? '先热身，按动作表现和剩余体力调整训练量。'
}

function Dial({ score }: { score?: number }) {
  return (
    <div
      className={s.dial}
      role="img"
      aria-label={score === undefined ? '战备指数待记录' : '战备指数 ' + score + ' 分，满分 100'}
    >
      <svg viewBox="0 0 124 124" aria-hidden="true" fill="none">
        <circle
          cx={62}
          cy={62}
          r={60}
          pathLength={100}
          stroke="var(--border)"
          strokeWidth={3}
          strokeDasharray=".25 1.75"
        />
        <circle cx={62} cy={62} r={51} stroke="var(--line)" strokeWidth={8} />
        {score !== undefined && score > 0 && (
          <circle
            cx={62}
            cy={62}
            r={51}
            pathLength={100}
            strokeWidth={8}
            stroke="currentColor"
            strokeDasharray={score + ' 100'}
            strokeLinecap="round"
            transform="rotate(-90 62 62)"
          />
        )}
      </svg>
      <span className="figure">{score ?? '—'}</span>
      <small>战备指数</small>
    </div>
  )
}

function Sleep({ days }: { days: Day[] }) {
  const { brain, date } = useApp()
  const [picked, setPicked] = useState(date)
  const [hovered, hover] = useState<string>()
  const current = days.find((d) => d.date === (hovered ?? picked)) ?? days[days.length - 1]
  const highest = Math.max(1, ...days.map((d) => d.recovery?.sleep ?? 0))
  return (
    <div className={s.sleep}>
      <div>
        <div className={s.sleepTitle}>
          <Moon size={16} />
          {current.date === date ? '昨晚睡眠' : shortDate(current.date) + ' 睡眠'}
        </div>
        <div>
          <b className="figure">{fmt(current.recovery?.sleep)}</b> <small>小时</small>
        </div>
        <small>近 7 天均值 {fmt(brain.sleep)} h</small>
      </div>
      {brain.sleep !== undefined ? (
        <div
          className={s.sleepWeek}
          role="group"
          aria-label="近七天睡眠时长，选择日期查看"
          onMouseLeave={() => hover(undefined)}
        >
          {days.map((d) => {
            const n = d.recovery?.sleep
            return (
              <button
                key={d.date}
                type="button"
                aria-label={dayLabel(d.date) + ' 睡眠' + (n === undefined ? '未记' : n + ' 小时')}
                aria-pressed={picked === d.date}
                data-active={current.date === d.date}
                onMouseEnter={() => hover(d.date)}
                onClick={() => {
                  setPicked(d.date)
                  hover(undefined)
                }}
              >
                <span>
                  {n === undefined ? '—' : <i style={{ height: Math.max(4, (n * 100) / highest) + '%' }} />}
                </span>
                {dayLabel(d.date).slice(-1)}
              </button>
            )
          })}
        </div>
      ) : (
        <p className="meta">先填昨晚睡了多久，就能开始跟踪变化。</p>
      )}
    </div>
  )
}

function Grades() {
  const { day } = useApp()
  return (
    <dl className={s.grades}>
      {ratings.map(({ key, title }) => {
        const score = day.recovery?.[key]
        const high = score !== undefined && (key === 'quality' ? score <= 2 : score >= 4)
        return (
          <div key={key} data-alert={high}>
            <dt>{title}</dt>
            <dd>
              {score ?? '—'}
              <small> / 5</small>
            </dd>
            <dd aria-hidden="true">
              {[1, 2, 3, 4, 5].map((n) => (
                <i key={n} data-on={n <= (score ?? 0)} />
              ))}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

export function Status({ days, edit }: { days: Day[]; edit: () => void }) {
  const { brain, date, profile } = useApp()
  const before = date < profile.person.start
  const missing = brain.confidence === '待记录'
  const review = brain.alerts.find((a) => a.key === 'lab-review')
  const tone = brain.pause
    ? 'red'
    : missing
      ? 'muted'
      : brain.deload || review || brain.soreJoints.length || brain.confidence === '有限'
        ? 'gold'
        : 'green'
  const heading = before && !brain.pause ? '计划尚未开始' : brain.readinessText
  return (
    <Card className={s.status + ' tone-' + tone}>
      <Title
        icon={<Activity size={20} />}
        action={
          <Button variant="gold" onClick={edit}>
            <PenLine />
            记录状态
          </Button>
        }
      >
        当日状态
      </Title>
      <div className={s.overview}>
        <Dial score={missing && !brain.pause ? undefined : brain.readiness} />
        <div>
          <h3>{heading}</h3>
          <p>
            <Gloss>{dailyAdvice(brain, before)}</Gloss>
          </p>
          <small>
            恢复资料{brain.confidence}
            {!before && ' · ' + brain.session.name}
          </small>
        </div>
      </div>
      <Sleep days={days} />
      <Grades />
      <div className={s.evidence}>
        <Science label="战备评分依据">
          {brain.reasons.length > 0 && (
            <p>
              <Gloss>{brain.reasons.join('，') + '。'}</Gloss>
            </p>
          )}
          {readinessMethod && (
            <p>
              <Gloss>{readinessMethod.method}</Gloss>
            </p>
          )}
          {review && (
            <Button className="small" variant="outline" onClick={() => navigate('health')}>
              复核健康记录
            </Button>
          )}
        </Science>
      </div>
    </Card>
  )
}

import { AlertTriangle, ArrowRight, ChevronRight, Play } from 'lucide-react'
import { clamp, diffDays } from '@/lib/time'
import { navigate, useApp } from '@/state'
import { openCalendar } from '@/state/overlays'
import { Button, Card, Gloss, Science } from '@/ui'
import { primaryAction } from './session'
import type { TrainingStatus } from './session'
import styles from './dashboard.module.css'

export function PauseNotice() {
  const { brain } = useApp()
  if (!brain.pause) return null
  const critical = brain.alerts.filter((a) => a.tone === 'red')
  const warnings = critical.length ? critical : brain.alerts.filter((a) => a.key === 'deload')
  return (
    <section role="alert" className={'panel ' + styles.pause}>
      <h2>
        <AlertTriangle size={21} />
        暂停训练
      </h2>
      {warnings.map((warning) => (
        <article key={warning.key}>
          <h3>{warning.title}</h3>
          <p>
            <Gloss>{warning.simple}</Gloss>
          </p>
          <Science>
            <Gloss>{warning.science}</Gloss>
          </Science>
        </article>
      ))}
    </section>
  )
}

export function Season({ status }: { status: TrainingStatus }) {
  const {
    profile: { person },
    date,
    brain,
  } = useApp()
  const { week, daysLeft, phase, plan, sessionIndex } = brain
  const contest = person.goal === '备赛'
  const days = diffDays(person.show, person.start) + 1
  const elapsed = diffDays(date, person.start) + 1
  const before = elapsed <= 0
  const totalWeeks = Math.ceil(days / 7)
  const count = contest ? totalWeeks : plan.days.length
  const index = before ? 0 : contest ? Math.min(week, totalWeeks) : sessionIndex + 1
  const progress = before ? 0 : contest ? clamp(elapsed / days, 0, 1) : index / count
  const progressLabel = contest ? '赛季进度' : '训练周期'
  const stage = phase === '巅峰周' ? phase : (phase === '备赛' && !contest ? '减脂' : phase) + '期'
  const action = primaryAction(brain, status, before)
  const [title, value, unit] = before
    ? ['距计划开始', 1 - elapsed, '天']
    : !contest
      ? [person.goal + '计划第', week, '周']
      : daysLeft > 0
        ? ['距比赛还有', daysLeft, '天']
        : ['赛后第', -daysLeft, '天']
  const eventDay = contest && daysLeft === 0
  const weekLabel = '第 ' + index + ' / ' + count + ' ' + (contest ? '周' : '天')
  return (
    <Card className={styles.hero}>
      <img
        className={styles.athlete}
        src={import.meta.env.BASE_URL + 'images/hero.webp'}
        alt=""
        fetchPriority="high"
      />
      <div className={styles.heroContent}>
        <div className={styles.stage}>
          <span className="eyebrow" lang="en">
            {contest ? (
              <>
                <span className={styles.intro}>Road to </span>Classic Pro
              </>
            ) : (
              'Training Plan'
            )}
          </span>
          <span>{stage}</span>
        </div>
        <h2 className={styles.countdown}>
          {eventDay ? (
            <span>
              今天是<span className="gold">比赛日</span>
            </span>
          ) : (
            <>
              {title}
              <span>
                <strong>{value}</strong>
                {unit}
              </span>
            </>
          )}
        </h2>
        <button
          type="button"
          className={styles.calendar}
          aria-label={progressLabel + '，' + (before ? '尚未开始' : weekLabel) + '，打开日历'}
          onClick={openCalendar}
        >
          <span>{before ? '尚未开始' : contest ? weekLabel : '周期' + weekLabel}</span>
          <span aria-hidden="true" className={styles.track}>
            <span style={{ width: progress * 100 + '%' }} />
          </span>
          <ChevronRight aria-hidden="true" size={16} />
        </button>
        <Button
          className={styles.heroButton}
          variant="gold"
          onClick={() => navigate(action.route, action.param)}
        >
          {action.play && <Play size={17} fill="currentColor" />}
          {action.label}
          {!action.play && <ArrowRight size={17} />}
        </Button>
      </div>
    </Card>
  )
}

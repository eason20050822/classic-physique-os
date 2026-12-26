import {
  ArrowRight,
  ArrowRightLeft,
  CalendarRange,
  CircleCheck,
  Dumbbell,
  Moon,
  Scale,
  ShieldAlert,
  Utensils,
} from 'lucide-react'
import { evidence } from '@/data/evidence'
import { swapInfo } from '@/lib/substitution'
import { fmt, signed } from '@/lib/time'
import { useApp } from '@/state'
import { openCalendar } from '@/state/overlays'
import { applyCoachSwaps } from '@/state/session'
import { Button, Card, Gloss, Insight, Science } from '@/ui'
import { Exports, Related } from './Actions'
import { readiness, weekSpan } from './review'
import type { Review } from './review'
import s from './coach.module.css'

const scoring = evidence.find((e) => e.title === '战备指数与减载提醒')

function Gauge({ score }: { score?: number }) {
  return (
    <div
      className={s.gauge}
      role="img"
      aria-label={'当日战备指数' + (score === undefined ? '待记录' : score + ' 分，满分 100')}
    >
      <svg viewBox="0 0 144 144" fill="none" aria-hidden="true">
        <g transform="rotate(130 72 72)">
          <circle
            cx="72"
            cy="72"
            r="62"
            pathLength="360"
            stroke="var(--border)"
            strokeWidth="9"
            strokeDasharray="280 360"
            strokeLinecap="round"
          />
          {!!score && (
            <circle
              cx="72"
              cy="72"
              r="62"
              pathLength="360"
              stroke="currentColor"
              strokeWidth="9"
              strokeDasharray={score * 2.8 + ' 360'}
              strokeLinecap="round"
            />
          )}
          {Array.from({ length: 21 }, (_, i) => (
            <path
              key={i}
              transform={'rotate(' + i * 14 + ' 72 72)'}
              d={i % 5 === 0 ? 'M 119 72 h 6' : 'M 122 72 h 3'}
              stroke={score !== undefined && i * 5 <= score ? 'currentColor' : 'var(--border)'}
              strokeWidth={i % 5 === 0 ? 2 : 1.5}
            />
          ))}
        </g>
      </svg>
      <strong className="figure">{score ?? '—'}</strong>
      <span>战备指数</span>
    </div>
  )
}

function Snapshot({ r }: { r: Review }) {
  const { brain: b } = useApp()
  const metrics = [
    {
      title: '周均体重',
      icon: Scale,
      value: fmt(b.avg, 2),
      unit: 'kg',
      detail:
        b.rate !== undefined
          ? '较前周 ' + signed(b.rate, 2) + '%'
          : r.weightDays
            ? '晨重 ' + r.weightDays + '/7 天'
            : '待记晨重',
    },
    {
      title: '有效工作组',
      icon: Dumbbell,
      value: r.logged ? r.totalSets : '—',
      unit: '组',
      detail: r.logged
        ? '训练 ' + r.trainingDays + ' 天' + (r.wasLogged ? ' · 前周 ' + r.lastSets + ' 组' : '')
        : '待记训练组',
    },
    {
      title: '饮食达标率',
      icon: Utensils,
      value: fmt(b.adherence, 0),
      unit: '%',
      detail: b.loggedMeals
        ? '完整日 ' + b.adherentDays + '/' + b.loggedMeals + ' 符合目标'
        : r.missingMeals
          ? '饮食尚未记完'
          : '待记全天饮食',
    },
    {
      title: '平均睡眠',
      icon: Moon,
      value: fmt(b.sleep),
      unit: 'h',
      detail:
        b.sleep !== undefined
          ? '已记 ' + b.days7.filter((d) => d.recovery?.sleep !== undefined).length + '/7 晚'
          : '待记睡眠',
    },
  ]
  return (
    <dl className={s.snapshot} aria-label="近七天关键指标">
      {metrics.map(({ title, icon: Icon, value, unit, detail }) => (
        <div key={title}>
          <dt>
            <Icon size={16} />
            {title}
          </dt>
          <dd>
            <strong className="figure">{value}</strong>
            {value !== '—' && <span>{unit}</span>}
          </dd>
          <dd>{detail}</dd>
        </div>
      ))}
    </dl>
  )
}

function JointPlan({ r }: { r: Review }) {
  const { brain } = useApp()
  if (!brain.soreJoints.length || brain.pause || r.before || brain.dayType === '休息') return null
  return (
    <div className={s.joints}>
      {r.skip.length > 0 && (
        <p className="negative">暂时没有合适的替代动作，先跳过{r.skip.map((ex) => ex.name).join('、')}。</p>
      )}
      {r.replaced.length > 0 && (
        <p className={s.applied}>
          <CircleCheck size={18} />
          已替换为{r.replaced.map((m) => m.to.name).join('、')}。已记录的组保持不变。
        </p>
      )}
      {r.swaps.length > 0 ? (
        <>
          <div className={s.pairList}>
            {r.swaps.map(({ from, to, joints }) => (
              <div key={from.id}>
                <p>
                  <span>{from.name}</span>
                  <ArrowRight size={16} />
                  <strong>{to.name}</strong>
                </p>
                <small>
                  避开{joints.join('、')}部位的负荷提示 · {swapInfo(from, to).label}
                </small>
              </div>
            ))}
          </div>
          <div className="row">
            <Button variant="gold" onClick={applyCoachSwaps}>
              <ArrowRightLeft />
              一键替换 {r.swaps.length} 个动作
            </Button>
            <small>只改当天计划，保留原有组。先空载试做，仍痛就停。</small>
          </div>
        </>
      ) : (
        !r.skip.length &&
        !r.replaced.length && <p className="meta">计划里没有匹配的关节提示。任何动作引起不适都应暂停。</p>
      )}
    </div>
  )
}

export function Overview({ r }: { r: Review }) {
  const { brain: b } = useApp()
  const [lead, ...urgent] = r.priority
  const score = readiness(b)
  const alert = b.pause || b.soreJoints.length > 0
  const heading = b.pause
    ? '暂停训练'
    : lead.key === 'steady' && lead.tone === 'green'
      ? b.readinessText
      : lead.title
  const tone = b.pause ? 'red' : score === undefined ? 'muted' : 'gold'
  return (
    <Card className={s.overview + ' tone-' + tone}>
      <div className={s.head}>
        <button
          type="button"
          onClick={openCalendar}
          aria-label={'选择周报日期，当前为 ' + r.start + ' 至 ' + r.end}
        >
          <CalendarRange size={17} />
          <span>{weekSpan(r.end)}</span>
          <span>
            {b.phase} · {r.before ? '计划前' : '第 ' + b.week + ' 周'}
          </span>
        </button>
        <Exports r={r} />
      </div>
      <div className={s.summary}>
        <div className={s.readiness} role={b.pause ? 'alert' : undefined}>
          <Gauge score={score} />
          <div className={s.assessment}>
            <p>恢复资料{b.confidence}</p>
            <h2 data-alert={alert}>
              {alert && <ShieldAlert size={22} />}
              {heading}
            </h2>
            {score !== undefined && b.reasons.length > 0 && (
              <p>
                {b.reasons.slice(0, 2).join(' · ')}
                {b.reasons.length > 2 ? ' 等 ' + b.reasons.length + ' 项' : ''}
              </p>
            )}
          </div>
          <p className={s.lead}>
            <Gloss>{(b.pause ? lead.title + '。' : '') + lead.simple}</Gloss>
          </p>
          <div className={s.decisions}>
            <Related to={lead.to} main />
            <Science label="战备评分依据">
              <p>
                <Gloss>{lead.science}</Gloss>
              </p>
              {b.reasons.length > 0 && <p>扣分项包括{b.reasons.join('、')}。</p>}
              {scoring && (
                <p>
                  <Gloss>{scoring.method}</Gloss>
                </p>
              )}
            </Science>
          </div>
        </div>
        <Snapshot r={r} />
      </div>
      {urgent.length > 0 && (
        <div className={s.urgent} role={b.pause ? 'alert' : undefined}>
          {urgent.map((a) => (
            <Insight key={a.key} advice={a} link={a.to !== 'workout' && a.to !== 'coach'} />
          ))}
        </div>
      )}
      <JointPlan r={r} />
    </Card>
  )
}

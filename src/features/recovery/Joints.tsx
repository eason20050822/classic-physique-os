import { useMemo, useState } from 'react'
import { ArrowRight, ArrowRightLeft, ChevronLeft, ChevronRight, Crosshair, PenLine } from 'lucide-react'
import { swapInfo } from '@/lib/substitution'
import { addDays, dayLabel } from '@/lib/time'
import { navigate, notify, setDate, useApp } from '@/state'
import { applyCoachSwaps } from '@/state/session'
import { joints } from '@/types'
import type { Day } from '@/types'
import { Button, Card, Gloss, Science, Title } from '@/ui'
import { heat, historyDays, shortDate, startDate } from './model'
import s from './recovery.module.css'

function painSummary(day: Day) {
  const pain = day.recovery?.pain
  const recorded = joints.filter((j) => pain?.[j] !== undefined)
  const sore = recorded.filter((j) => (pain?.[j] ?? 0) > 0)
  if (!recorded.length) return '未记录关节感受'
  if (!sore.length)
    return recorded.length === joints.length ? '六处均无痛' : '已记录 ' + recorded.length + ' 处，均无痛'
  return sore.map((j) => j + ' ' + pain?.[j] + ' 分').join('、')
}

function Column({ day, selected, choose }: { day: Day; selected: boolean; choose: () => void }) {
  const pain = day.recovery?.pain
  const readings = joints.map((j) => j + (pain?.[j] === undefined ? '未记' : pain[j] + '分'))
  return (
    <button
      type="button"
      className={s.column}
      aria-label={dayLabel(day.date) + '，' + readings.join('，')}
      aria-pressed={selected}
      onClick={choose}
    >
      <strong>{day.date.slice(-2)}</strong>
      {joints.map((j) => (
        <span key={j} data-level={heat(pain?.[j])}>
          {pain?.[j] ?? '—'}
        </span>
      ))}
    </button>
  )
}

export function JointHistory({ edit }: { edit: () => void }) {
  const { date, mode, profile } = useApp()
  const [end, setEnd] = useState(date)
  const days = historyDays(profile, end, 7, mode)
  const [selected, pick] = useState(date)
  const current = days.find((d) => d.date === selected) ?? days[days.length - 1]
  const first = days[0].date
  const lastPain = useMemo(() => {
    let latest: string | undefined
    for (const d of profile.days) {
      if (d.date >= date || d.date < startDate(mode) || (latest && latest >= d.date)) continue
      if (joints.some((j) => (d.recovery?.pain?.[j] ?? 0) > 0)) latest = d.date
    }
    return latest
  }, [profile, date, mode])
  const pageTo = (target: string) => {
    const next = target > date ? date : target
    setEnd(next)
    pick(next)
  }
  const switchDay = () => {
    if (setDate(current.date)) {
      notify('已切到 ' + current.date + '，可以查看或补记当天状态。')
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }
  return (
    <Card className={s.jointCard}>
      <Title
        icon={<Crosshair size={20} />}
        action={
          current.date === date ? (
            <Button variant="outline" onClick={edit}>
              <PenLine />
              记录关节
            </Button>
          ) : (
            <Button onClick={() => pageTo(date)}>返回当日</Button>
          )
        }
      >
        关节热力图
      </Title>
      <div className={s.week}>
        <Button
          variant="ghost"
          className="square"
          aria-label="前七天"
          disabled={first <= startDate(mode)}
          onClick={() => pageTo(addDays(end, -7))}
        >
          <ChevronLeft />
        </Button>
        <span>
          {shortDate(first)} — {shortDate(end)}
        </span>
        <Button
          variant="ghost"
          className="square"
          aria-label="后七天"
          disabled={end === date}
          onClick={() => pageTo(addDays(end, 7))}
        >
          <ChevronRight />
        </Button>
      </div>
      <div
        className={s.heatmap}
        role="group"
        aria-label="各部位不适分数，点选日期列查看"
        style={{ gridTemplateColumns: 'var(--joint-label) repeat(' + days.length + ', minmax(0, 1fr))' }}
      >
        <div className={s.labels} aria-hidden="true">
          <span>日</span>
          {joints.map((j) => (
            <span key={j}>{j}</span>
          ))}
        </div>
        {days.map((d) => (
          <Column day={d} key={d.date} selected={d.date === current.date} choose={() => pick(d.date)} />
        ))}
      </div>
      <div className={s.key}>
        <span>
          <i data-level="clear" />0 无痛
        </span>
        <span>
          <i data-level="watch" />
          1–3 留意
        </span>
        <span>
          <i data-level="reduce" />
          4–6 减载
        </span>
        <span>
          <i data-level="stop" />
          7–10 暂停
        </span>
        <span>— 未记</span>
      </div>
      <div className={s.jointSummary}>
        <div aria-live="polite">
          <span>{shortDate(current.date)}</span> {painSummary(current)}
        </div>
        {current.date !== date ? (
          <Button variant="outline" className="small" onClick={switchDay}>
            切到这天
            <ChevronRight />
          </Button>
        ) : lastPain ? (
          <Button variant="ghost" className="small" onClick={() => pageTo(lastPain)}>
            上次不适 {shortDate(lastPain)}
            <ChevronRight />
          </Button>
        ) : (
          <small>点选日期列查看</small>
        )}
      </div>
    </Card>
  )
}

export function PainPlan() {
  const { brain, lib, date, profile, day } = useApp()
  const { soreJoints, swaps, pause } = brain
  if (pause || !soreJoints.length) return null
  const rest = brain.dayType === '休息' || date < profile.person.start
  const warning = brain.alerts.find((a) => a.key === 'joint')
  const exercises = brain.session.items.map((i) => lib.exercise[i.exerciseId])
  const skip = exercises.filter(
    (ex) => ex?.caution.some((j) => soreJoints.includes(j)) && !swaps.some((m) => m.from.id === ex.id),
  )
  const replaced = Object.entries(day.substitutions ?? {}).filter(
    ([from, to]) =>
      lib.exercise[from]?.caution.some((j) => soreJoints.includes(j)) &&
      exercises.some((ex) => ex?.id === to && !ex.caution.some((j) => soreJoints.includes(j))),
  )
  return (
    <Card className={s.swaps}>
      <Title
        icon={<ArrowRightLeft size={20} />}
        action={
          !rest && (
            <Button variant="ghost" onClick={() => navigate('workout')}>
              查看训练记录
              <ChevronRight />
            </Button>
          )
        }
      >
        {soreJoints.join('、')}不适
      </Title>
      {rest ? (
        <p>今天先休息，避开引起不适的动作。持续疼痛请找专业人员评估。</p>
      ) : (
        <>
          <p>跳过引起不适的动作。替换后先空载试做，仍痛就停。</p>
          {swaps.map(({ from, to, joints: hit }) => (
            <div key={from.id} className={s.swapRow}>
              <div>
                <span className="muted">{from.name}</span>
                <ArrowRight size={16} />
                <strong>{to.name}</strong>
              </div>
              <small>
                原动作涉及{hit.join('、')} · {swapInfo(from, to).label}
              </small>
            </div>
          ))}
          {replaced.length > 0 && (
            <p className={s.applied}>
              已替换为{replaced.map(([, id]) => lib.exercise[id].name).join('、')}。原有组记录已保留。
            </p>
          )}
          {skip.length > 0 ? (
            <p className={s.noMatch}>没有合适替换，先暂停{skip.map((ex) => ex.name).join('、')}。</p>
          ) : (
            !swaps.length &&
            !replaced.length && <p className="meta">计划中没有匹配的关节提示。任何动作引起不适都应暂停。</p>
          )}
          {swaps.length > 0 && (
            <div className={s.apply}>
              <Button variant="gold" onClick={applyCoachSwaps}>
                <ArrowRightLeft />
                一键替换 {swaps.length} 个动作
              </Button>
              <small>只改当天计划，保留已完成的组。</small>
            </div>
          )}
        </>
      )}
      <Science label="避痛调整依据">
        {warning && (
          <p>
            <Gloss>{warning.science}</Gloss>
          </p>
        )}
        <a href="https://www.nhs.uk/symptoms/joint-pain/" target="_blank" rel="noreferrer">
          NHS · 关节疼痛与就医提示
        </a>
      </Science>
    </Card>
  )
}

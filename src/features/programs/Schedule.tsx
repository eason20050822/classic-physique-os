import { useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  CircleCheck,
  Dumbbell,
  Moon,
  TriangleAlert,
} from 'lucide-react'
import { activityPicture } from '@/data/illustrations'
import { loadGuide } from '@/data/load-guides'
import { scheduleProgram } from '@/lib/schedule'
import { addDays, dayLabel } from '@/lib/time'
import { sessionFor } from '@/lib/training'
import { editProfile, getState, navigate, notify, useApp } from '@/state'
import type { PlanItem, Program } from '@/types'
import { Button, Card, Gloss, Modal, Photo, Science, Segments, Term, Title } from '@/ui'
import { muscleVolume, setsFor, splitFor, targetFor } from './model'
import { DayStrip } from './Shared'
import styles from './programs.module.css'

export function Volume({ plan, onClose }: { plan: Program; onClose: () => void }) {
  const { lib } = useApp()
  const [period, setPeriod] = useState<'weekly' | 'total'>('weekly')
  const distribution = muscleVolume(plan, lib)
  const split = splitFor(plan)
  const max = distribution[0].total
  const length = plan.days.length
  return (
    <Modal open onClose={onClose} title="计划容量">
      <div className="stack">
        <div className="between">
          <div>
            <h3 className={styles.planName}>{plan.name}</h3>
            <p className="meta">
              {length} 天一轮 · {period === 'total' ? '每轮' : '每周'} {split[period]} 组
            </p>
          </div>
          {length !== 7 && (
            <Segments
              label="容量周期"
              value={period}
              items={[
                { value: 'weekly', label: '折算每周' },
                { value: 'total', label: '每轮' },
              ]}
              onChange={setPeriod}
            />
          )}
        </div>
        <ul className={styles.distribution} aria-label="各主肌群的计划组数">
          {distribution.map((row) => (
            <li key={row.muscle}>
              <span>{row.muscle}</span>
              <div aria-hidden="true">
                <i style={{ width: (max ? (row.total / max) * 100 : 0) + '%' }} />
              </div>
              <strong>{row[period]} 组</strong>
            </li>
          ))}
        </ul>
        <div>
          <p className="meta">每组只计入动作的主肌群。这里显示常规计划量，实际完成量请看训练记录。</p>
          {length !== 7 && <p className="meta">按每轮组数 × 7 ÷ {length} 折算周均值，各项分别四舍五入。</p>}
        </div>
      </div>
    </Modal>
  )
}

function Technique({ item, onClose }: { item: PlanItem; onClose: () => void }) {
  const { lib } = useApp()
  const exercise = lib.exercise[item.exerciseId]
  const guide = loadGuide(exercise)
  return (
    <Modal open onClose={onClose} title="动作技术卡">
      <div className="stack">
        <div className={styles.identity}>
          <Photo index={activityPicture[exercise.muscle]} className={styles.picture} />
          <div>
            <h3>{exercise.name}</h3>
            <p className="meta">
              {exercise.muscle} · {exercise.kind} · {exercise.level}
            </p>
          </div>
        </div>
        <div className={styles.cue}>
          <p className="gold">
            {targetFor(item, exercise)} · <Term>RIR</Term> {item.rir} · 休息 {item.rest} 秒
          </p>
          <p>
            <Gloss>{exercise.simple}</Gloss>
          </p>
        </div>
        <dl className={styles.instructions}>
          <dt>准备</dt>
          <dd>
            <Gloss>{exercise.setup}</Gloss>
          </dd>
          <dt>动作</dt>
          <dd>
            <Gloss>{exercise.motion}</Gloss>
          </dd>
          <dt>呼吸</dt>
          <dd>
            <Gloss>{exercise.breathing}</Gloss>
          </dd>
          <dt>记录</dt>
          <dd>
            <Gloss>{guide.note}</Gloss>
          </dd>
        </dl>
        <Science label="动作节奏与受力">
          <p>
            <Gloss>{exercise.tempo}</Gloss>
          </p>
          <p>
            <Gloss>{exercise.mechanics}</Gloss>
          </p>
        </Science>
        <Button variant="outline" onClick={() => navigate('exercises', item.exerciseId)}>
          <BookOpen />
          查看完整教学与纠错
          <ArrowRight />
        </Button>
      </div>
    </Modal>
  )
}

type ScheduleProps = {
  plan: Program
  selected: number
  onPick: (index: number) => void
}

export function Schedule({ plan, selected, onPick }: ScheduleProps) {
  const { brain, lib, day } = useApp()
  const [detail, setDetail] = useState<number>()
  const current = brain.plan.id === plan.id ? brain.sessionIndex : undefined
  const session = plan.days[selected]
  const first = session.items[0]
  const nextTraining = plan.days
    .map((_, i) => (selected + i + 1) % plan.days.length)
    .find((i) => plan.days[i].items.length > 0)
  const changed =
    selected === current &&
    (brain.dayType !== session.type ||
      brain.phase === '巅峰周' ||
      Object.keys(day.substitutions ?? {}).length > 0)

  return (
    <Card>
      <Title
        icon={<CalendarDays size={20} />}
        action={
          current !== undefined && current !== selected ? (
            <Button variant="ghost" className="small" onClick={() => onPick(current)}>
              回到当天
            </Button>
          ) : (
            <span className="meta">{plan.days.length} 天一轮</span>
          )
        }
      >
        每日安排
      </Title>
      <DayStrip selected={selected} days={plan.days} onPick={onPick} current={current} />
      <div className={styles.sessionHeading}>
        <div className={styles.identity}>
          <Photo
            index={first ? activityPicture[lib.exercise[first.exerciseId].muscle] : 8}
            className={styles.picture}
          />
          <div>
            <h3>{session.name}</h3>
            <p className="meta">
              {selected === current && <span className="positive">当天 · </span>}第 {selected + 1} 天 ·{' '}
              {first ? session.items.length + ' 个动作 · ' + setsFor(session) + ' 组' : '休息日'}
            </p>
          </div>
        </div>
        {selected === current && (
          <Button variant="outline" onClick={() => navigate('workout')}>
            <Dumbbell />
            训练记录
            <ChevronRight />
          </Button>
        )}
      </div>
      {brain.pause && (
        <p className={styles.caution}>
          <TriangleAlert size={17} />
          当天建议暂停训练，计划仅供查看。
        </p>
      )}
      {changed && <p className={styles.notice}>这里展示常规计划。当天的减量、改练或替换以训练记录页为准。</p>}
      {first ? (
        <div>
          <div className={styles.tableHead}>
            <span>动作</span>
            <span>每组目标</span>
            <span>
              <Term>RIR</Term>
            </span>
            <span>组间休息</span>
          </div>
          <ol className={styles.movements}>
            {session.items.map((item, i) => {
              const ex = lib.exercise[item.exerciseId]
              return (
                <li key={i}>
                  <button type="button" onClick={() => setDetail(i)} title="查看动作技术卡">
                    <span className={styles.exerciseName}>
                      <b>{String(i + 1).padStart(2, '0')}</b>
                      <span>
                        <strong>{ex.name}</strong>
                        <small>
                          {ex.muscle} · {ex.kind}
                        </small>
                      </span>
                    </span>
                    <span className={styles.prescription}>{targetFor(item, ex)}</span>
                    <span>
                      <span className={styles.mobileLabel}>RIR </span>
                      {item.rir}
                    </span>
                    <span>
                      <span className={styles.mobileLabel}>休 </span>
                      {item.rest} 秒
                    </span>
                    <ChevronRight size={17} aria-label="查看技术卡" />
                  </button>
                </li>
              )
            })}
          </ol>
          <p className={styles.tip}>
            点动作看技术卡。<Term>RIR</Term> 表示做完一组后还能再做几次。
          </p>
        </div>
      ) : (
        <div className={styles.rest}>
          <Moon size={25} />
          <p>这一天没有安排力量训练。</p>
          {nextTraining !== undefined && (
            <Button onClick={() => onPick(nextTraining)} variant="soft">
              查看下一练 · 第 {nextTraining + 1} 天<ArrowRight />
            </Button>
          )}
        </div>
      )}
      {detail !== undefined && session.items[detail] && (
        <Technique item={session.items[detail]} onClose={() => setDetail(undefined)} />
      )}
    </Card>
  )
}

export function Activate({
  plan,
  initial,
  onActivated,
  onClose,
}: {
  plan: Program
  initial: number
  onActivated: (index: number) => void
  onClose: () => void
}) {
  const { brain, date, day, lib } = useApp()
  const [start, setStart] = useState(initial)
  const [failure, setFailure] = useState(false)
  const active = brain.plan.id === plan.id
  const choice = plan.days[start]
  const override =
    day.dayType !== undefined ||
    day.sessionIndex !== undefined ||
    !!Object.keys(day.substitutions ?? {}).length

  function apply() {
    const ok = editProfile((p) => scheduleProgram(p, lib, date, plan.id, start))
    if (!ok) {
      setFailure(true)
      return
    }
    const scheduled = sessionFor(getState().profile, date, lib)
    onActivated(scheduled.sessionIndex)
    onClose()
    notify(dayLabel(date) + ' 已安排“' + scheduled.session.name + '”，原有记录已保留。')
  }

  return (
    <Modal open title={active ? '调整起始日' : '启用计划'} onClose={onClose}>
      <div className="stack">
        <div>
          <h3 className={styles.planName}>{plan.name}</h3>
          <p className="meta">
            {date.slice(0, 4)} 年 {dayLabel(date)} 生效。选择这一天从哪一节开始。
          </p>
        </div>
        <DayStrip days={plan.days} selected={start} onPick={setStart} />
        <div className={styles.preview} aria-live="polite">
          <p className="meta">常规轮转预览</p>
          {[0, 1, 2].map((offset) => {
            const iso = addDays(date, offset)
            if (iso > '2200-12-31') return null
            const index = (start + offset) % plan.days.length
            return (
              <div key={offset}>
                <span>{dayLabel(iso)}</span>
                <span>第 {index + 1} 天</span>
                <strong>{plan.days[index].name}</strong>
              </div>
            )
          })}
        </div>
        <div className={styles.explainer}>
          <p>按上面的顺序逐日轮转，已有的后续单独排课仍然有效。过去的日程和已记的训练组都会保留。</p>
          {override && <p className="gold">将清除当天手动选课、日类型和动作替换设置，饮食目标随日程更新。</p>}
          {brain.phase === '巅峰周' && <p className="gold">预览为常规安排。巅峰周仍按赛前日历减量。</p>}
          {brain.pause && <p className="negative">当天建议暂停训练。调整计划不会解除暂停提醒。</p>}
          {failure && (
            <p role="alert" className="negative">
              排课未保存。请检查计划、日期或档案同步状态后重试。
            </p>
          )}
        </div>
        <div className={styles.dialogActions}>
          <Button onClick={onClose}>取消</Button>
          <Button variant="gold" disabled={!choice} onClick={apply}>
            <CircleCheck />
            {active ? '确认调整' : '确认启用'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

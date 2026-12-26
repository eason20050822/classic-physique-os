import { ArrowUpRight, ChevronRight, ListOrdered, Ruler } from 'lucide-react'
import { activityPicture } from '@/data/illustrations'
import type { physiquePriorities } from '@/lib/priorities'
import { fmt } from '@/lib/time'
import { navigate, useApp } from '@/state'
import type { Exercise } from '@/types'
import { Button, Card, Gloss, Insight, Photo, Science, Tag, Title } from '@/ui'
import { names, readout } from './readings'
import type { Measure, Reading } from './readings'
import s from './focus.module.css'

function Technique({ exercise }: { exercise: Exercise }) {
  return (
    <button className={s.technique} type="button" onClick={() => navigate('exercises', exercise.id)}>
      <Photo index={activityPicture[exercise.muscle]} className={s.photo} />
      <span>
        <small>{exercise.muscle} · 看动作讲解</small>
        <b>{exercise.name}</b>
      </span>
      <ArrowUpRight size={19} />
    </button>
  )
}

type Priorities = ReturnType<typeof physiquePriorities>

export default function Focus({
  priorities,
  readings,
  selected,
  select,
  record,
}: {
  priorities: Priorities
  readings: Reading[]
  selected: Measure
  select: (key: Measure) => void
  record: () => void
}) {
  const { lib, profile, brain } = useApp()
  const { rows, focus, excluded } = priorities
  const active = rows.find((row) => row.key === selected) ?? rows[0]
  const candidate = readings.filter((r) => r.key !== 'waist' && r.key !== 'shoulderWidth')
  const recorded = candidate.filter((r) => r.latest).length
  const initialExercise = lib.exercise[focus.exerciseId]
  const caution =
    brain.pause ||
    brain.deload ||
    brain.soreJoints.length > 0 ||
    brain.phase === '巅峰周' ||
    brain.alerts.some((alert) => ['fast', 'stage-review', 'lab-review', 'performance'].includes(alert.key))
  return (
    <Card className={s.card}>
      <Title
        icon={<ListOrdered size={20} />}
        sub={active ? '按低于目标的百分比排序，肩宽与腰围不参与。' : undefined}
        action={
          <Tag tone={active ? 'gold' : 'muted'}>{recorded ? '已测 ' + recorded + ' / 5 项' : '待核实'}</Tag>
        }
      >
        弱项优先级
      </Title>
      {excluded.length > 0 && (
        <p className="gold">
          {excluded.map((key) => names[key]).join('、')}
          的推算值超出可记录范围，未用于排序。请打开围度目标核对腰围或指定这些部位的目标。
        </p>
      )}
      {active ? (
        <div className={s.analysis}>
          <ol className={s.order}>
            {rows.map((row, i) => (
              <li key={row.key}>
                <button type="button" aria-pressed={active.key === row.key} onClick={() => select(row.key)}>
                  <span className={s.rank}>{String(i + 1).padStart(2, '0')}</span>
                  <b>{names[row.key]}</b>
                  <span className={s.compare}>
                    {readout(row.current)} / {readout(row.target)} cm
                  </span>
                  <span className={s.percent}>
                    差 {row.ratio < 0.0001 ? '不足 0.01' : fmt(row.ratio * 100, row.ratio < 0.01 ? 2 : 1)}%
                  </span>
                  <ChevronRight size={16} />
                </button>
              </li>
            ))}
          </ol>
          <div className={s.next} aria-live="polite">
            <Insight key={active.key} advice={active.advice} />
            <Technique exercise={active.exercise} />
          </div>
        </div>
      ) : recorded ? (
        <div className={s.fallback}>
          <h3>{excluded.length ? '暂无可确认的弱项' : '已测项目均达到个人参考'}</h3>
          <p>同样条件下定期复测，结合动作表现和照片判断下一步。</p>
          {recorded < candidate.length && (
            <>
              <p className="meta">
                还缺
                {candidate
                  .filter((r) => !r.latest)
                  .map((r) => names[r.key])
                  .join('、')}
                。
              </p>
              <Button variant="outline" onClick={record}>
                <Ruler />
                补记围度
              </Button>
            </>
          )}
          <Button onClick={() => navigate('checkin')}>
            对比形体照片
            <ArrowUpRight />
          </Button>
        </div>
      ) : (
        <div className={s.fallback}>
          <h3>
            {profile.person.goal}方向 · {focus.priority}
          </h3>
          <p>
            <Gloss>{focus.verify}</Gloss>
          </p>
          <Button variant="outline" onClick={record}>
            <Ruler />
            记录围度
          </Button>
          <Science label="为什么先看这里">
            <Gloss>{caution ? '先处理恢复或赛程安排，暂不增加训练量。' : focus.action + focus.lead}</Gloss>
          </Science>
          {initialExercise && <Technique exercise={initialExercise} />}
        </div>
      )}
    </Card>
  )
}

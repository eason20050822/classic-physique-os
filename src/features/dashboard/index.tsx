import { ChevronRight, History, ListChecks } from 'lucide-react'
import { activityPicture } from '@/data/illustrations'
import { loadGuide } from '@/data/load-guides'
import { previousSets } from '@/lib/training'
import { navigate, useApp } from '@/state'
import { Button, Card, Gloss, Insight, Photo, Progress, Title } from '@/ui'
import { IntakeCard } from './Intake'
import { Metrics } from './Metrics'
import { PauseNotice, Season } from './Season'
import { trainingStatus } from './session'
import type { TrainingStatus } from './session'
import { WeightTrend } from './WeightTrend'
import styles from './dashboard.module.css'

function ExerciseHistory({ id }: { id: string }) {
  const { profile, date, lib } = useApp()
  const exercise = lib.exercise[id]
  const [prior] = previousSets(profile, date, id)
  const set = prior?.sets[0]
  const guide = loadGuide(exercise)
  return (
    <div className={styles.history}>
      <span>
        <History size={16} />
        {exercise.name}
      </span>
      {set ? (
        <span>
          {prior.date.slice(5).replace('-', '/')} 首组
          <b>
            {set.kg > 0 && (
              <>
                {guide.loadLabel === '重量' ? null : guide.loadLabel}
                {set.kg} kg ×{' '}
              </>
            )}
            {set.reps} {guide.unit}
          </b>
        </span>
      ) : (
        <span>暂无往次记录</span>
      )}
    </div>
  )
}

function Training({ status }: { status: TrainingStatus }) {
  const { profile, brain, lib, date } = useApp()
  const { planned, completed, rest, done, next, recorded } = status
  const { session, plan, pause } = brain
  const before = date < profile.person.start
  const exerciseId = next?.exerciseId ?? session.items[0]?.exerciseId
  const photo = rest || pause ? 8 : exerciseId ? activityPicture[lib.exercise[exerciseId].muscle] : 7
  const showPlan = !rest && !before
  const name = before ? '计划尚未开始' : rest && session.items.length ? '休息日' : session.name
  return (
    <Card className={styles.training}>
      <Title
        action={
          <Button
            variant="ghost"
            className={styles.detailButton}
            onClick={() => navigate('programs', plan.id)}
          >
            我的计划 <ChevronRight size={16} />
          </Button>
        }
      >
        今日训练
      </Title>
      <div className={styles.trainingSummary}>
        <Photo index={photo} className={styles.photo} />
        <div className={styles.session}>
          <h3>{name}</h3>
          {showPlan ? (
            <div className={styles.sets}>
              <span>{session.items.length} 个动作</span>
              <span>
                {pause ? '暂停' : done ? '已完成' : '已记录'} <b>{completed}</b> / {planned} 组
              </span>
              {recorded > completed && <span>另记 {recorded - completed} 组</span>}
            </div>
          ) : (
            <p className="meta">
              {before ? plan.name : recorded ? '已记录 ' + recorded + ' 个正式组' : '今天未安排力量训练'}
            </p>
          )}
          {showPlan && (
            <Progress
              max={planned}
              value={completed}
              label="计划内正式组完成度"
              tone={pause ? 'red' : done ? 'green' : 'gold'}
            />
          )}
        </div>
        {!before && (
          <Button
            variant="outline"
            className={styles.log}
            onClick={() =>
              pause ? navigate('recovery') : navigate('workout', rest ? undefined : next?.exerciseId)
            }
          >
            {pause ? '查看恢复' : '训练记录'} <ChevronRight size={16} />
          </Button>
        )}
      </div>
      {showPlan && !pause && exerciseId ? (
        <ExerciseHistory id={exerciseId} />
      ) : (
        <div className={styles.history}>
          <span>
            <ListChecks size={16} />
            {pause ? '先处理今天的暂停提醒' : before ? profile.person.start + ' 开始' : plan.name}
          </span>
        </div>
      )}
    </Card>
  )
}

function Coach() {
  const { brain } = useApp()
  const [lead] = brain.alerts
  return (
    <Card className={styles.coach}>
      <Title
        action={
          <Button variant="ghost" className={styles.detailButton} onClick={() => navigate('coach')}>
            查看周报 <ChevronRight size={16} />
          </Button>
        }
      >
        教练诊断
      </Title>
      {brain.pause ? (
        <div className={styles.review}>
          <h3>先处理暂停提醒</h3>
          <p>周报中可以查看战备分的变化依据和后续安排。</p>
          <p className="meta">
            <Gloss>{brain.reasons.join('，')}</Gloss>
          </p>
        </div>
      ) : (
        lead && <Insight advice={lead} link={lead.to !== 'coach' && lead.key !== 'steady'} />
      )}
    </Card>
  )
}

export default function Dashboard() {
  const { brain, day } = useApp()
  const status = trainingStatus(brain, day)
  return (
    <div className={'stack ' + styles.dashboard}>
      <PauseNotice />
      <Season status={status} />
      <Metrics />
      <div className={styles.columns}>
        <WeightTrend />
        <IntakeCard />
      </div>
      <div className={styles.columns}>
        <Training status={status} />
        <Coach />
      </div>
    </div>
  )
}

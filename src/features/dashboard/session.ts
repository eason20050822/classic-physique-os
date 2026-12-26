import type { Brain, Day, Route } from '@/types'

// A warm-up can resume a session. Extra sets on one movement never finish another.
export function trainingStatus(brain: Brain, day: Day) {
  const recorded = day.sets.filter((set) => !set.warmup)
  const items = brain.session.items.map((item) => ({
    ...item,
    logged: recorded.filter((set) => set.exerciseId === item.exerciseId).length,
  }))
  const planned = items.reduce((n, item) => n + item.sets, 0)
  const completed = items.reduce((n, item) => n + Math.min(item.sets, item.logged), 0)
  const rest = brain.dayType === '休息' || !planned
  const started = day.sets.length > 0
  const done = planned > 0 && completed === planned
  const next = items.find((item) => item.logged < item.sets)
  return { planned, completed, rest, started, done, next, recorded: recorded.length }
}

export type TrainingStatus = ReturnType<typeof trainingStatus>

export function primaryAction(
  brain: Brain,
  status: TrainingStatus,
  beforeStart: boolean,
): {
  label: string
  route: Route
  param?: string
  play?: boolean
} {
  if (brain.pause) {
    if (brain.alerts.some((a) => a.key === 'bp' || a.key === 'glucose'))
      return { label: '复核健康记录', route: 'health' }
    if (brain.alerts.some((a) => a.key === 'stage-review')) return { label: '复核晨重', route: 'peak' }
    return { label: '查看恢复', route: 'recovery' }
  }
  if (beforeStart) return { label: '查看计划', route: 'programs', param: brain.plan.id }
  if (status.rest) {
    if (brain.phase === '巅峰周') return { label: '查看赛程', route: 'peak' }
    return { label: '查看恢复', route: 'recovery' }
  }
  if (status.done) return { label: '查看训练记录', route: 'workout' }
  if (brain.soreJoints.length) return { label: '查看避痛建议', route: 'recovery' }
  if (brain.confidence === '待记录') return { label: '记录恢复', route: 'recovery' }
  if (brain.deload) return { label: '查看减量建议', route: 'workout' }
  return {
    label: status.started ? '继续训练' : '开始训练',
    route: 'workout',
    param: status.started ? status.next?.exerciseId : undefined,
    play: true,
  }
}

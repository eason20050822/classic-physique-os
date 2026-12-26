import { loadGuide } from '@/data/load-guides'
import { assess } from '@/lib/brain'
import { intakeFor, mealInProgress } from '@/lib/diet'
import { weeklyReport } from '@/lib/report'
import { addDays, fmt, mean, signed } from '@/lib/time'
import { e1RM, isWork } from '@/lib/training'
import { joints } from '@/types'
import type { Advice, AppState, Brain, Day, Library, Route } from '@/types'

export const shortDate = (date: string) => date.slice(5).replace('-', '/')
export const weekSpan = (end: string) => shortDate(addDays(end, -6)) + ' – ' + shortDate(end)
export const valueLabel = (value: number | undefined, unit: string, digits = 1, change = false) =>
  value === undefined
    ? '—'
    : (change ? signed(value, digits) : fmt(value, digits)) + (unit === '%' ? '' : ' ') + unit

export function readiness(b: Brain) {
  // An empty recovery form is not an observation of the fallback score.
  return b.confidence === '待记录' && !b.pause ? undefined : b.readiness
}
function peak(values: (number | undefined)[]) {
  const recorded = values.filter((value) => value !== undefined)
  return recorded.length ? Math.max(...recorded) : undefined
}
export function painAt(day: Day) {
  return peak(joints.map((joint) => day.recovery?.pain?.[joint]))
}
function comparable(days: Day[], lib: Library) {
  return new Set(
    days
      .flatMap((d) => d.sets)
      .filter((s) => {
        if (!isWork(s)) return false
        const ex = lib.exercise[s.exerciseId]
        return ex && loadGuide(ex).estimate && e1RM(s.kg, s.reps, s.rir) !== undefined
      })
      .map((s) => s.exerciseId),
  )
}

const safety = ['bp', 'glucose', 'stage-review', 'joint']
export function destination(to: Route | undefined, pause: boolean) {
  if (pause && (to === 'workout' || to === 'programs')) return 'recovery'
  return to
}

function adviceFor(brain: Brain, context: Advice[], before: boolean) {
  const adapt = (a: Advice): Advice => {
    // Never put normal training cues or next-session tests next to a stop signal.
    if (brain.pause && ['strength-change', 'excess', 'waist', 'gain'].includes(a.key)) {
      return { ...a, simple: '先暂停训练，处理今天的提醒。恢复后再复核这项变化。', to: 'recovery' }
    }
    if (before && a.key === 'joint' && !brain.pause)
      return { ...a, simple: '计划还没开始，先避开让关节不舒服的动作。', to: 'recovery' }
    return a
  }
  const alerts = brain.alerts.map(adapt)
  const urgent = [...safety, ...(brain.pause ? ['deload'] : []), 'lab-review'].flatMap((key) =>
    alerts.filter((a) => a.key === key),
  )
  let lead = urgent[0] ?? alerts[0]
  if (lead.key === 'steady' && (before || brain.confidence !== '充足')) {
    lead = {
      ...lead,
      title: before ? '计划尚未开始' : '先补齐恢复记录',
      simple: before
        ? '先记录晨重、睡眠和关节感受。计划开始后再对照训练表现。'
        : '把睡眠时长和关节感受补齐，再决定今天练多少。',
      tone: 'blue',
      to: 'recovery',
    }
  }
  const priority = [lead, ...urgent.slice(1)]
  const follow = [...alerts.filter((a) => !priority.some((p) => p.key === a.key)), ...context.map(adapt)]
  return { priority, follow }
}

type RecordInput = Pick<AppState, 'brain' | 'date' | 'day' | 'profile' | 'lib'>
export function buildReview({ brain: b, date, day, profile, lib }: RecordInput) {
  const report = weeklyReport(profile, date, b, lib)
  const before = date < profile.person.start
  const prior = b.days14.filter((d) => d.date < report.start)
  const now = b.days7
  const rows = new Map(b.days14.map((d) => [d.date, d]))
  const points = b.series.slice(-14).map((p) => {
    const d = rows.get(p.date)
    const isPartial = !!d && mealInProgress(d, date)
    const score =
      p.date === date
        ? readiness(b)
        : d && (d.recovery || d.health || d.peak || d.weight !== undefined)
          ? readiness(assess(profile, p.date, lib))
          : undefined
    return {
      date: p.date,
      weight: p.weight,
      waist: d?.measurements?.waist,
      sets: d?.sets.length ? d.sets.filter(isWork).length : undefined,
      kcal: d && !isPartial ? intakeFor(d, lib)?.kcal : undefined,
      sleep: d?.recovery?.sleep,
      pain: d ? painAt(d) : undefined,
      steps: d?.recovery?.steps,
      score,
      isPartial,
    }
  })
  const week = points.slice(-7)
  const previous = points.slice(0, 7)
  const missingMeals = week.filter((p) => p.isPartial).length
  const logged = week.some((p) => p.sets !== undefined)
  const wasLogged = previous.some((p) => p.sets !== undefined)
  const comparableBefore = comparable(prior, lib)
  const matches = [...comparable(now, lib)].filter((id) => comparableBefore.has(id))
  const waistDays = points.filter((p) => p.waist !== undefined)
  const waistSpan =
    b.waistDelta === undefined
      ? undefined
      : shortDate(waistDays[0].date) + ' 至 ' + shortDate(waistDays.at(-1)!.date)
  const jointScores = joints.map((joint) => ({
    joint,
    current: day.recovery?.pain?.[joint],
    highest: peak(now.map((d) => d.recovery?.pain?.[joint])),
    count: now.filter((d) => d.recovery?.pain?.[joint] !== undefined).length,
  }))
  const swaps = before || b.pause || b.dayType === '休息' ? [] : b.swaps
  const exercises = b.session.items.map((i) => lib.exercise[i.exerciseId])
  const affects = (id: string) => lib.exercise[id]?.caution.some((j) => b.soreJoints.includes(j))
  const skip = exercises.filter((ex) => ex && affects(ex.id) && !swaps.some((s) => s.from.id === ex.id))
  const replaced = Object.entries(day.substitutions ?? {})
    .filter(([from, to]) => affects(from) && !affects(to) && exercises.some((ex) => ex?.id === to))
    .map(([from, to]) => ({ from: lib.exercise[from], to: lib.exercise[to] }))
  const { priority, follow } = adviceFor(b, report.context, before)
  const tasks = report.tasks
    .filter((t) => t.id !== 'week-keep' || report.trainingDays > 0)
    .map((t) => {
      if (t.id === 'week-pause')
        return {
          ...t,
          task: '暂停训练，先处理今天的警报。',
          why: priority[0].simple,
          to: destination(priority[0].to, true) ?? 'recovery',
        }
      if (b.pause && t.id === 'week-food') return { ...t, task: '挑 3 天，完整记录三餐、加餐、用油和饮料。' }
      return t
    })
  const done = tasks.filter((t) => day.completed?.includes(t.id)).length
  const series: Metric[] = [
    {
      key: 'weight',
      name: '晨重',
      unit: 'kg',
      digits: 2,
      label: '平均晨重',
      current: b.avg,
      prior: b.previousAvg,
      to: 'physique',
    },
    {
      key: 'waist',
      name: '腰围',
      unit: 'cm',
      digits: 1,
      label: '末次腰围',
      current: week.findLast((d) => d.waist !== undefined)?.waist,
      prior: previous.findLast((d) => d.waist !== undefined)?.waist,
      to: 'physique',
    },
    {
      key: 'sets',
      name: '训练组',
      unit: '组',
      digits: 0,
      label: '有效工作组',
      current: logged ? report.totalSets : undefined,
      prior: wasLogged ? report.lastSets : undefined,
      to: 'workout',
    },
    {
      key: 'kcal',
      name: '饮食',
      unit: 'kcal',
      digits: 0,
      label: '日均摄入',
      current: report.kcal,
      prior: mean(previous.map((p) => p.kcal)),
      to: 'nutrition',
    },
    {
      key: 'sleep',
      name: '睡眠',
      unit: 'h',
      digits: 1,
      label: '平均睡眠',
      current: b.sleep,
      prior: report.previousSleep,
      to: 'recovery',
    },
    {
      key: 'pain',
      name: '关节',
      unit: '分',
      digits: 0,
      label: '关节最高不适',
      current: peak(week.map((p) => p.pain)),
      prior: peak(previous.map((p) => p.pain)),
      to: 'recovery',
    },
    {
      key: 'steps',
      name: '步数',
      unit: '步',
      digits: 0,
      label: '日均步数',
      current: b.steps,
      prior: mean(previous.map((p) => p.steps)),
      to: 'recovery',
    },
    {
      key: 'score',
      name: '战备',
      unit: '分',
      digits: 1,
      label: '平均战备指数',
      current: mean(week.map((p) => p.score)),
      prior: mean(previous.map((p) => p.score)),
      to: 'recovery',
    },
  ]
  return {
    ...report,
    before,
    previousEnd: addDays(report.start, -1),
    points,
    series,
    logged,
    wasLogged,
    matches,
    jointScores,
    missingMeals,
    waistSpan,
    priority,
    follow,
    swaps,
    skip,
    replaced,
    tasks,
    done,
    checkinDays: now.filter((d) => d.checkIn).length,
    maxPain: peak(week.map((p) => p.pain)),
    fatigueDays: now.filter((d) => d.recovery?.fatigue !== undefined).length,
  }
}

export type Key = 'weight' | 'waist' | 'sets' | 'kcal' | 'sleep' | 'pain' | 'steps' | 'score'
export type Metric = {
  key: Key
  name: string
  label: string
  unit: string
  digits: number
  current?: number
  prior?: number
  to: Route
}
export type Review = ReturnType<typeof buildReview>
export type Point = Review['points'][number]

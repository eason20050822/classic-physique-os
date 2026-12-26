import type { Advice, Brain, Library, Profile, Route } from '@/types'
import { labFlags, markers } from '@/data/health'
import { jointInstructions } from '@/data/load-guides'
import { beginnerFocus } from '@/data/seasons'
import { physiquePriorities } from './priorities'
import { intakeFor, mealInProgress } from './diet'
import { energyBalance } from './energy'
import { isWork } from './training'
import { addDays, mean, fmt, signed } from './time'

export interface FollowUp {
  id: string
  task: string
  why: string
  to: Route
}
export function weeklyReport(profile: Profile, date: string, b: Brain, lib: Library) {
  const start = addDays(date, -6),
    prior = b.days14.filter((d) => d.date < start),
    days = b.days7
  const completeDays = days.filter((d) => !mealInProgress(d, date))
  const meals = completeDays.map((d) => intakeFor(d, lib)).filter((n) => n !== undefined)
  const deficits = completeDays.map((d) => energyBalance(profile, d, lib)?.deficit)
  const meanDeficit = mean(deficits),
    kcal = mean(meals.map((m) => m.kcal)),
    protein = mean(meals.map((m) => m.protein))
  const previousSleep = mean(prior.map((d) => d.recovery?.sleep)),
    fatigue = mean(days.map((d) => d.recovery?.fatigue))
  const totalSets = b.volume.reduce((n, v) => n + v.sets, 0),
    lastSets = b.volume.reduce((n, v) => n + v.previous, 0)
  const cardioDays = days.filter((d) => d.recovery?.minutes !== undefined),
    cardio = cardioDays.reduce((n, d) => n + (d.recovery?.minutes ?? 0), 0)
  const weightDays = days.filter((d) => d.weight !== undefined).length,
    trainingDays = days.filter((d) => d.sets.some(isWork)).length
  const statusChanges = days.filter((d) => d.checkIn).map((d) => ({ date: d.date, ...d.checkIn! }))
  const recent = statusChanges.at(-1)
  const prevCheck = profile.days
    .filter((d) => d.checkIn && d.date < (recent?.date ?? start))
    .sort((a, b) => b.date.localeCompare(a.date))[0]?.checkIn
  const flags = days.flatMap((d) =>
    labFlags(d, profile.person.sex).map((flag) => ({ ...flag, date: d.date })),
  )
  const context: Advice[] = []
  const tasks: FollowUp[] = []
  function add(id: string, task: string, why: string, to: Route) {
    if (!tasks.some((t) => t.id === 'week-' + id)) tasks.push({ id: 'week-' + id, task, why, to })
  }
  const lead = beginnerFocus(profile.person)
  const priorities = physiquePriorities(profile, date, b, lib)
  const has = (key: string) => b.alerts.some((a) => a.key === key)
  if (b.pause) {
    add('pause', '暂停训练，先处理今天的警报。', b.alerts[0].simple, b.alerts[0].to ?? 'health')
  } else if (
    b.phase === '巅峰周' &&
    b.dayType === '休息' &&
    (b.deload || b.soreJoints.length > 0 || has('lab-review'))
  ) {
    add(
      'stage-rest',
      '今天优先休息，先复核关节、疲劳和健康记录。',
      '赛前安排是减量上限，出现不适时不需要补练。',
      'recovery',
    )
  } else if (b.deload) {
    add(
      'ease',
      '下次先去掉每个动作的最后一组，不安排力竭组。',
      '这周恢复或训练量发出了减载信号。',
      'programs',
    )
  }
  for (const joint of b.soreJoints.slice(0, 2)) {
    if (b.pause || b.dayType === '休息') break
    const match = b.swaps.find((s) => s.joints.includes(joint))
    add(
      'pain-' + ['肩', '肘', '腕', '下背', '膝', '踝'].indexOf(joint),
      match
        ? '跳过' + match.from.name + '。无痛时可空载试做' + match.to.name + '。'
        : '暂停会加重' + joint + '部不适的动作。',
      jointInstructions[joint],
      'workout',
    )
  }
  if (flags.length && !b.pause) {
    const names = [...new Set(flags.map((f) => markers[f.key].name))]
    context.push({
      key: 'labs',
      title: '复核体检变化',
      simple: '本周有 ' + names.length + ' 项读数需要核对，先看原始化验单和测量条件。',
      science:
        names.join('、') +
        '。最近一次提醒在 ' +
        flags.at(-1)?.date +
        '，单次偏离不能确认疾病或给出用药建议。',
      tone: 'gold',
      to: 'health',
    })
    add('labs', '把有标记的测量结果和原始报告放在一起核对。', '优先复查单位、时间和临床参考区间。', 'health')
  }
  if (b.confidence !== '充足' || (b.sleep ?? 8) < 7 || (fatigue ?? 0) >= 3.5) {
    add(
      'sleep',
      '连续 3 天固定起床时间，记录睡眠、疲劳和关节感受。',
      '有了可比的恢复记录，系统才能判断何时恢复训练量。',
      'recovery',
    )
  }
  if (b.sleep !== undefined && previousSleep !== undefined && b.sleep < previousSleep - 0.5) {
    context.push({
      key: 'sleepchange',
      title: '睡眠时长在减少',
      simple:
        '本周平均少睡了 ' +
        fmt(previousSleep - b.sleep, 1) +
        ' 小时。今晚把最后一项非必要活动提早结束，观察明早精神。',
      science:
        '近 7 天 ' +
        fmt(b.sleep) +
        ' 小时，此前 7 天 ' +
        fmt(previousSleep) +
        ' 小时。均值只使用有记录的夜晚，建议结合睡眠质量和训练表现。',
      tone: 'gold',
      to: 'recovery',
    })
  }
  if (b.rate === undefined || weightDays < 4) {
    add(
      'weight',
      '未来一周至少记录 4 次晨重，尽量覆盖周初和周末。',
      '相邻两周各至少 4 次，系统才会比较周均变化。',
      'physique',
    )
  } else if (b.waistDelta !== undefined && b.waistDelta <= -0.5 && Math.abs(b.rate) < 0.3) {
    context.push({
      key: 'waist',
      title: '体重稳定，腰围在变',
      simple: '先维持目前的饮食与有氧。下周同一时间复量腰围，别因几天体重没动急着减餐。',
      science:
        '近期腰围 ' +
        signed(b.waistDelta) +
        ' cm，周均体重 ' +
        signed(b.rate, 2) +
        '%。测量误差和胃肠内容物也可能影响腰围。',
      tone: 'green',
      to: 'physique',
    })
  }
  if (b.phase === '增肌' && b.rate !== undefined && b.rate > 0.6 && (b.waistDelta ?? 0) > 0.5) {
    context.push({
      key: 'gain',
      title: '增重需要复核',
      simple: '先维持餐量，查一周调味油和零食。下周再用同一软尺和主项表现复核。',
      science:
        '本周均重 ' +
        signed(b.rate, 2) +
        '%，腰围变化 ' +
        signed(b.waistDelta) +
        ' cm。短期变化不能直接区分脂肪、肌肉与水分。',
      tone: 'gold',
      to: 'nutrition',
    })
  }
  for (const key of ['fast', 'performance', 'protect', 'plateau', 'diet', 'excess', 'low']) {
    const advice = b.alerts.find((a) => a.key === key)
    if (!advice || b.pause || ((key === 'plateau' || key === 'low') && (b.deload || flags.length))) continue
    add(key, advice.simple, advice.science, advice.to ?? 'coach')
  }
  if (b.loggedMeals < 5)
    add(
      'food',
      '挑两个训练日和一个休息日，完整记录三餐、加餐、用油与饮料。',
      '有 ' + b.loggedMeals + ' 天可用于比较。未记完的日期暂不计入周均，可在分餐记录里确认全天已记完。',
      'nutrition',
    )
  if (!b.pause && !b.deload && b.phase !== '巅峰周' && trainingDays < Math.min(2, profile.person.frequency))
    add('baseline', '训练时记下动作、重量、次数和还能做几次。', lead.lead, 'workout')
  if (b.strength !== undefined) {
    const drop = b.strength < -4
    context.push({
      key: 'strength-change',
      title: drop ? '同动作成绩回落' : '可比动作力量',
      simple: drop
        ? '核对是否换了器械或动作幅度。条件一致时，先减掉辅助加练组，观察下两次主项。'
        : b.deload || b.soreJoints.length
          ? '保留动作记录，等恢复后再比较同一项成绩。'
          : '下周用相同器械、相同动作范围再测一次，别把估算最大重量当训练目标。',
      science:
        '相邻两周都有可比记录的动作取各自最好 e1RM，按动作计算相对变化后平均为 ' +
        signed(b.strength, 2) +
        '%。对应组的 RIR 变化 ' +
        signed(b.rirDelta) +
        '。',
      tone: drop ? 'gold' : 'blue',
      to: 'workout',
    })
  }
  if (recent && prevCheck)
    context.push({
      key: 'check-change',
      title: '形体对比',
      simple: '把 ' + recent.date + ' 的照片和之前同视角照片并排。先确认机位与动作，再看轮廓。',
      science:
        '自评分变化，饱满 ' +
        signed(recent.fullness - prevCheck.fullness, 0) +
        '、干度 ' +
        signed(recent.dryness - prevCheck.dryness, 0) +
        '、分离 ' +
        signed(recent.separation - prevCheck.separation, 0) +
        '、泵感 ' +
        signed(recent.pump - prevCheck.pump, 0) +
        '。仅描述主观感受。',
      tone: 'blue',
      to: 'checkin',
    })
  if (priorities.rows.length && !b.pause) context.push(priorities.rows[0].advice)
  if (b.phase === '巅峰周' && !b.pause && !b.deload && !b.soreJoints.length && !has('lab-review'))
    add('stage', '演练一次五个规定动作，复核比赛日物品。', '保留充足体力，以完成上台流程为目标。', 'peak')
  if (!recent || b.waistDelta === undefined)
    add(
      'checkin',
      '同一地点和时间测一次腰围，固定机位拍一组形体照。',
      '连续比较两次以上，帮助识别体重趋势之外的变化。',
      'checkin',
    )
  if (
    !b.pause &&
    !b.deload &&
    !b.soreJoints.length &&
    !flags.length &&
    b.phase !== '巅峰周' &&
    !has('fast') &&
    !has('performance')
  ) {
    add(
      'keep',
      '把本周一个主项安排在下次相同的训练顺序，按上次余力复核。',
      '先固定顺序、器械、动作幅度，再判断是否有进步。',
      'workout',
    )
  }
  if (!b.pause)
    add(
      'review',
      '7 天后回看同一组指标，只评估这周实际做过的调整。',
      '不要同时大改训练、有氧和饮食，避免看不清哪个变化起作用。',
      'coach',
    )
  return {
    start,
    end: date,
    trainingDays,
    weightDays,
    totalSets,
    lastSets,
    cardio,
    cardioDays: cardioDays.length,
    previousSleep,
    fatigue,
    meanDeficit,
    kcal,
    protein,
    priorities,
    context,
    tasks,
  }
}

import type { Advice, Brain, Library, Profile, Measurements } from '@/types'
import { labFlags, markers } from '@/data/health'
import { joints } from '@/types'
import {
  addDays,
  clamp,
  diffDays,
  fmt,
  getDay,
  lastWeight,
  mean,
  normalized,
  signed,
  windowDays,
} from './time'
import { intakeFor, targetsFor, mealInProgress } from './diet'
import { assessLook, previousMorning, phaseAt, peakTarget, peakDetail, fatAt } from './stage'
import { kgSlope, weightSeries } from './physique'
import { compareStrength, safeSwaps, sessionFor, weeklyLoads, isWork } from './training'

export function targetAt(profile: Profile, date: string, lib: Library) {
  const phase = phaseAt(profile, date)
  if (phase === '巅峰周') return peakTarget(profile, lib, date)
  const fat = fatAt(profile, date)
  return targetsFor(
    { ...profile.person, bodyFat: fat },
    lastWeight(profile, date),
    sessionFor(profile, date, lib).dayType,
    phase,
  )
}
// Keep the requested adjustment and its destination together. Only one change at a time.
function plateauAction(
  foodOK: boolean,
  hold: boolean,
  steps: number | undefined,
  change: number | undefined,
  hasWaist: boolean,
  canReduce: boolean,
): Pick<Advice, 'simple' | 'to'> {
  if (!foodOK) return { simple: '把漏记的零食、用油和饮料补齐，先连续记满一周。', to: 'nutrition' }
  if (hold)
    return { simple: '先记录睡眠、疲劳和关节感受，复核主项成绩，暂时别再减餐或增加有氧。', to: 'recovery' }
  if (change === undefined || !steps)
    return { simple: '对照计步设备，补记一周步数和腰围，先别改餐。', to: 'recovery' }
  if (!hasWaist)
    return { simple: '先在相同条件下量两次腰围，间隔至少 5 天。暂时维持餐量和活动。', to: 'physique' }
  if (change < -0.1)
    return { simple: '这周走得少了。身体允许时逐渐恢复到上周的水平，暂时不动餐量。', to: 'recovery' }
  if (change > 0.1)
    return { simple: '这周已经多走了不少。先维持现在的步数和餐量，7 天后复查。', to: 'recovery' }
  if (steps < 10000) return { simple: '每天轻松多走 800 步，餐量不动，7 天后复查。', to: 'recovery' }
  if (!canReduce)
    return {
      simple: '休息日的餐量已经接近估算的静息消耗，先维持饮食和活动，请营养师核对摄入与恢复。',
      to: 'nutrition',
    }
  return {
    simple: '活动量已经不低。先核对份量，营养师确认摄入充足后，可只在休息日少 15 克碳水，7 天后再评估。',
    to: 'nutrition',
  }
}
export function assess(profile: Profile, date: string, lib: Library): Brain {
  const { person } = profile,
    day = getDay(profile, date)
  const { plan, session, sessionIndex, dayType: plannedType } = sessionFor(profile, date, lib)
  const phase = phaseAt(profile, date)
  const weight = lastWeight(profile, date)
  const week = Math.max(1, Math.floor(diffDays(date, person.start) / 7) + 1),
    daysLeft = diffDays(person.show, date)
  const days14 = windowDays(profile, date, 14),
    days7 = windowDays(profile, date, 7),
    prior = days14.filter((d) => d.date < addDays(date, -6))
  const history = profile.days.filter((d) => d.date <= date).sort((a, b) => a.date.localeCompare(b.date))
  const measured = history.reduce<Measurements>((v, d) => ({ ...v, ...d.measurements }), {})
  const waists = days14.filter((d) => d.measurements?.waist !== undefined)
  const waistDelta =
    waists.length >= 2 && diffDays(waists.at(-1)!.date, waists[0].date) >= 5
      ? normalized(waists.at(-1)!.measurements!.waist! - waists[0].measurements!.waist!)
      : undefined
  const series = weightSeries(history, date, 112),
    avg = series.at(-1)?.avg,
    previousAvg = series.at(-8)?.avg
  const rate =
    avg && previousAvg && series.at(-1)!.count >= 4 && series.at(-8)!.count >= 4
      ? normalized((avg / previousAvg - 1) * 100)
      : undefined
  const slope = kgSlope(days7)
  const recentWeights = days7.filter((d) => d.weight !== undefined)
  const weeklySlope =
    slope !== undefined &&
    recentWeights.length >= 5 &&
    diffDays(recentWeights.at(-1)!.date, recentWeights[0].date) >= 5
      ? normalized((700 * slope) / weight)
      : undefined
  const earlyDrop = rate === undefined && (weeklySlope ?? 0) < -1
  const rapid = (rate ?? 0) < -1 || earlyDrop
  const { strength, rirDelta } = compareStrength(days7, prior, lib)
  const losingStrength = (strength ?? 0) < -5 || (rirDelta ?? 0) < -1
  const volume = weeklyLoads(days7, prior, lib, person)
  const target = targetAt(profile, date, lib),
    intake = intakeFor(day, lib)
  const meals = days7.filter((d) => !mealInProgress(d, date) && intakeFor(d, lib) !== undefined)
  const adherentDays = meals.filter((d) => {
    const n = intakeFor(d, lib)!
    const t = targetAt(profile, d.date, lib)
    return normalized(Math.abs(n.kcal - t.kcal) * 10) <= t.kcal && normalized(n.protein * 10) >= 9 * t.protein
  }).length
  const loggedMeals = meals.length,
    adherence = loggedMeals ? (100 * adherentDays) / loggedMeals : undefined
  const sleep = mean(days7.map((d) => d.recovery?.sleep)),
    steps = mean(days7.map((d) => d.recovery?.steps))
  const oldSteps = mean(prior.map((d) => d.recovery?.steps))
  const stepCoverage = [prior, days7].every(
    (arr) => arr.filter((d) => d.recovery?.steps !== undefined).length >= 4,
  )
  const ten = windowDays(profile, date, 10),
    trend = kgSlope(ten)
  const plateau =
    phase === '备赛' &&
    trend !== undefined &&
    ten.filter((d) => d.weight !== undefined).length === 10 &&
    Math.abs(normalized((trend * 700) / weight)) < 0.15 &&
    rate !== undefined &&
    Math.abs(rate) < 0.3 &&
    Math.abs(weeklySlope ?? 0) < 0.5 &&
    !(waistDelta !== undefined && waistDelta <= -0.5)
  const r = day.recovery,
    health = day.health
  const soreJoints = joints.filter((j) => (r?.pain?.[j] ?? 0) > 0)
  const pain = Math.max(0, ...soreJoints.map((j) => r?.pain?.[j] ?? 0))
  const flags = labFlags(day, person.sex)
  const alertBP = flags.some((f) => f.urgent && (f.key === 'sbp' || f.key === 'dbp'))
  const urgentGlucose = flags.find((f) => f.urgent && f.key === 'glucose')
  const lowGlucose = (health?.glucose ?? 5) < 3.9
  const otherFlags = flags.filter((f) => !f.urgent)
  const pending = days7.flatMap((d, index) =>
    d.date === date
      ? []
      : labFlags(d, person.sex)
          .filter((flag) => !days7.slice(index + 1).some((later) => later.health?.[flag.key] !== undefined))
          .map((flag) => d.date + ' ' + markers[flag.key].name),
  )
  const reviewHealth = otherFlags.length > 0 || pending.length > 0
  const redFlag = alertBP || !!urgentGlucose
  const look =
    day.peak || phase === '巅峰周'
      ? assessLook(day.peak ?? {}, day.weight, previousMorning(profile.days, date))
      : undefined
  const stageReview = look?.title === '先查安全'
  const pause =
    redFlag || stageReview || pain >= 7 || (r?.sleep ?? 8) < 4 || (r?.fatigue === 5 && (r?.quality ?? 5) <= 2)
  const painRecorded = !!r?.pain && Object.keys(r.pain).length > 0
  const observed = [
    r?.sleep,
    r?.quality,
    r?.stress,
    r?.soreness,
    r?.fatigue,
    painRecorded ? true : undefined,
  ].filter((x) => x !== undefined).length
  const confidence =
    observed === 0 ? '待记录' : observed >= 5 && r?.sleep !== undefined && painRecorded ? '充足' : '有限'
  const reasons: string[] = []
  let readiness = 100
  function take(points: number, text: string) {
    if (points > 0) {
      readiness -= points
      reasons.push(text + ' −' + points)
    }
  }
  take((6 - observed) * 4, '恢复信息不全')
  if (r?.sleep !== undefined) take(Math.max(0, Math.round((7.5 - r.sleep) * 9)), '睡眠时长')
  take((4 - (r?.quality ?? 4)) * 4, '睡眠质量')
  take(((r?.stress ?? 2) - 2) * 4, '压力')
  take(((r?.fatigue ?? 2) - 2) * 6, '疲劳')
  take(((r?.soreness ?? 2) - 2) * 4, '酸痛')
  take(pain * 5, '关节不适')
  take((strength ?? 0) < -5 ? 8 : 0, '力量下降')
  take(rapid ? (earlyDrop ? 4 : 8) : 0, earlyDrop ? '晨重下降需复核' : '掉重过快')
  take(volume.some((v) => v.sets >= v.mrv) ? 10 : 0, '周容量偏高')
  take(loggedMeals >= 4 && (adherence ?? 100) < 60 ? 5 : 0, '饮食偏差')
  take(redFlag ? 100 : 0, '需要处理健康读数')
  take(stageReview ? 75 : 0, '赛前晨重需复核')
  const recentFatigue = days7.filter((d) => (d.recovery?.fatigue ?? 0) >= 4).length
  const deload =
    pause ||
    readiness < 60 ||
    pain >= 4 ||
    recentFatigue >= 3 ||
    ((strength ?? 0) < -5 && ((sleep ?? 8) < 7 || (rirDelta ?? 0) < -1)) ||
    volume.some((v) => v.sets >= v.mrv)
  readiness = clamp(
    readiness,
    0,
    pause ? 25 : deload ? 59 : confidence === '待记录' ? 65 : confidence === '有限' ? 80 : 100,
  )
  const stageRest = phase === '巅峰周' && (deload || soreJoints.length > 0 || reviewHealth)
  const dayType = stageRest ? '休息' : plannedType
  const readinessText = pause
    ? '暂停训练'
    : stageRest
      ? '优先休息'
      : dayType === '休息'
        ? '按计划休息'
        : deload
          ? '减量保状态'
          : confidence === '待记录'
            ? '先做恢复打卡'
            : phase === '巅峰周'
              ? '轻练保状态'
              : soreJoints.length
                ? '绕开不适部位'
                : readiness >= 88 && person.years >= 1 && !reviewHealth && !rapid && !losingStrength
                  ? '可尝试进阶'
                  : '正常按表练'
  const swaps =
    pause || dayType === '休息'
      ? []
      : safeSwaps(
          session.items.map((i) => i.exerciseId),
          soreJoints,
          lib,
        )
  const alerts: Advice[] = []
  const add = (a: Advice) => alerts.push(a)
  if (alertBP)
    add({
      key: 'bp',
      title: '暂停训练并复测血压',
      simple:
        '如有胸痛、呼吸困难、视力或说话异常、无力等症状，立即联系当地急救。无症状时安静至少 1 分钟再测，仍高请尽快联系医生。',
      science: '收缩压 ≥180 或舒张压 ≥120 mmHg 触发保守拦截。单次测量不能确诊，不自行调整用药。',
      tone: 'red',
      to: 'health',
    })
  if (urgentGlucose)
    add({
      key: 'glucose',
      title: lowGlucose ? '先处理低血糖风险' : '先处理高血糖风险',
      simple: urgentGlucose.message,
      science: lowGlucose
        ? '今日空腹血糖低于 3.9 mmol/L，优先核对单位与测量情况。'
        : '今日空腹血糖达到 13.9 mmol/L 或以上。按照保守原则，先暂停训练并与医护核实。空腹报告不能代表现在的血糖。',
      tone: 'red',
      to: 'health',
    })
  if (look && stageReview)
    add({
      key: 'stage-review',
      title: '先复核晨重',
      simple: look.simple,
      science: look.science,
      tone: 'red',
      to: 'peak',
    })
  if (soreJoints.length)
    add({
      key: 'joint',
      title: soreJoints.join('、') + '需要留意',
      simple: pause
        ? '先停练，明显疼痛、外伤或活动受限时及时就医。'
        : stageRest
          ? '今天优先休息，不做替换或加练。若疼痛持续请找专业人员评估。'
          : '先跳过引起不适的动作。' +
            (swaps.length
              ? '可试 ' + swaps[0].to.name + '，空载仍痛就停。'
              : '无痛范围内活动，持续不适请找专业人员评估。'),
      science:
        '今日最高不适 ' +
        pain +
        '/10。按主肌、计量单位和关节标签筛选，优先相近路径。未标记风险不代表动作一定无痛。',
      tone: 'red',
      to: pause || dayType === '休息' ? 'recovery' : 'workout',
    })
  if (confidence === '待记录' && !pause)
    add({
      key: 'check',
      title: '先了解今天的状态',
      simple: '先记昨晚睡了多久、累不累、哪里疼，再决定今天练多重。',
      science: '缺少当日恢复资料，战备分暂时封顶 65。这个分数是训练提示，不能判断身体是否健康。',
      tone: 'blue',
      to: 'recovery',
    })
  if (deload && !redFlag)
    add({
      key: 'deload',
      title: pause || stageRest ? '把恢复放在第一位' : '安排减载',
      simple: pause
        ? (r?.sleep !== undefined && r.sleep < 4
            ? '昨晚只睡了 ' + fmt(r.sleep) + ' 小时，今天先停练。'
            : '今天先停练。') + '休息并复查睡眠和不适，持续异常请咨询专业人士。'
        : stageRest
          ? '今天休息，不补训练量。明早复查睡眠、疲劳和不适，再看赛前安排。'
          : '本周先减掉约三分之一的工作组，每组留 3 次余力，睡好再评估。',
      science:
        '近 7 天高疲劳 ' +
        recentFatigue +
        ' 天，均睡 ' +
        fmt(sleep) +
        ' 小时，同动作估算力量变化 ' +
        signed(strength) +
        '%。' +
        reasons.join('，'),
      tone: pause && !stageReview && pain < 7 ? 'red' : 'gold',
      to: 'recovery',
    })
  if (reviewHealth)
    add({
      key: 'lab-review',
      title: '复核健康记录',
      simple: otherFlags.length
        ? '今天的' +
          otherFlags.map((f) => markers[f.key].name).join('、') +
          '值得复核。请先确认单位、采样条件和报告区间，持续异常请咨询医护。'
        : '近 7 天有异常读数还没更新。先核对报告和复测情况，与医护确认后再增加训练负荷。',
      science: [
        ...otherFlags.map((f) => markers[f.key].name + ' ' + f.message),
        ...(pending.length ? ['本周尚无后续记录的项目有 ' + pending.join('、') + '。'] : []),
      ].join(' '),
      tone: 'gold',
      to: 'health',
    })
  if (losingStrength && !pause && !deload && !rapid) {
    add({
      key: 'performance',
      title: '上次训练比平时吃力',
      simple:
        dayType === '休息'
          ? '今天按计划休息，下次先复核动作和余力。'
          : '今天不加重量或次数。核对主项的器械、幅度和休息时间，先用能多留 3 次余力的重量做稳。',
      science:
        '相邻两周同动作估算力量变化 ' +
        signed(strength, 2) +
        '%，对应组 RIR 变化 ' +
        signed(rirDelta, 2) +
        '。估算力量下降超过 5% 或余力减少超过 1 次时，先排查动作条件与疲劳，不能据此判断肌肉流失。',
      tone: 'gold',
      to: 'workout',
    })
  }
  if (target.protected)
    add({
      key: 'protect',
      title: '暂缓自动减脂',
      simple: '先维持规律饮食，别继续减餐。和运动营养师核对体重、恢复与实际能量需要。',
      science: '年龄、体重指数或体脂估值超出自动减脂的适用范围。体脂目测误差较大，系统关闭自动热量缺口。',
      tone: 'gold',
      to: 'nutrition',
    })
  if (earlyDrop)
    add({
      key: 'fast',
      title: '近几天的晨重降得快',
      tone: 'gold',
      to: 'nutrition',
      simple: '先保持正常餐量和饮水，别急着加有氧。接下来三天起床后在同一台秤上复测。',
      science:
        '近 7 天有 ' +
        recentWeights.length +
        ' 次晨重，按实际间隔拟合为 ' +
        signed(slope, 3) +
        ' kg/天，折周约 ' +
        signed(weeklySlope, 2) +
        '%。还缺一周可比的均重，短期水分变化很常见，无法据此判断肌肉流失。',
    })
  else if (rapid)
    add({
      key: 'fast',
      title: losingStrength ? '体重降得快，训练也更吃力' : '本周体重降得偏快',
      simple: losingStrength
        ? '先别减餐或加有氧。恢复规律进食和睡眠，连续看 3 天晨重，再对照同一动作的成绩。短期变化还不能说明掉了肌肉。'
        : '先别加有氧或减餐。恢复平时的饮水和餐量，连续看 3 天晨重和训练表现。',
      science:
        '两周均重变化 ' +
        signed(rate, 2) +
        '%，同动作力量变化 ' +
        signed(strength) +
        '%，RIR 变化 ' +
        signed(rirDelta) +
        '。超过每周 1% 时应留意瘦体重风险，也可能是水分和糖原波动。',
      tone: 'gold',
      to: 'nutrition',
    })
  if (
    plateau &&
    !target.protected &&
    !deload &&
    !soreJoints.length &&
    !reviewHealth &&
    (person.goal !== '备赛' || daysLeft > 7)
  ) {
    const rest = targetsFor({ ...person, bodyFat: fatAt(profile, date) }, weight, '休息', phase)
    const canReduce = !rest.protected && rest.kcal - 60 >= rest.rmr
    const foodOK = loggedMeals >= 6 && (adherence ?? 0) >= 80
    const enoughSteps =
      stepCoverage && steps !== undefined && oldSteps !== undefined && oldSteps > 0 && steps > 0
    const hold = losingStrength || confidence !== '充足'
    const change = enoughSteps ? normalized((steps - oldSteps) / oldSteps) : undefined
    add({
      key: 'plateau',
      title: '体重趋稳，先看执行',
      ...plateauAction(foodOK, hold, steps, change, waistDelta !== undefined, canReduce),
      science:
        '7 天晨重斜率 ' +
        signed(slope, 3) +
        ' kg/天。10 天晨重斜率 ' +
        signed(trend, 3) +
        ' kg/天，周均变化 ' +
        signed(rate, 2) +
        '%，腰围变化 ' +
        signed(waistDelta) +
        ' cm。饮食达标 ' +
        fmt(adherence, 0) +
        '%，日均 ' +
        fmt(steps, 0) +
        ' 步，上周日均 ' +
        fmt(oldSteps, 0) +
        ' 步。两周各记录至少 4 天、步数变化在 10% 内时才视为活动稳定。休息日估算 ' +
        rest.kcal +
        ' kcal，静息消耗约 ' +
        rest.rmr +
        ' kcal。只调整一个变量。',
      tone: 'gold',
    })
  }
  const high = volume.filter((v) => v.sets > v.mav).sort((a, b) => b.sets / b.mrv - a.sets / a.mrv)[0]
  if (high && !pause)
    add({
      key: 'excess',
      title: high.muscle + '训练量偏高',
      simple: high.muscle + '这周练得多，先撤掉最后一个加练动作，等恢复后再看。',
      science:
        '当前 ' +
        high.sets +
        ' 组，MAV 上沿参考 ' +
        high.mav +
        ' 组，MRV 观察线 ' +
        high.mrv +
        ' 组。个人恢复能力会变化。',
      tone: high.tone,
      to: 'programs',
    })
  const trained = days7.filter((d) => d.sets.some(isWork)).length
  // Forecast only for timing the "add work" prompt. Weekly totals always use
  // completed working sets. Don't remind someone to add sets mid-session.
  const leftFor = (muscle: string) =>
    dayType === '休息'
      ? 0
      : session.items
          .filter((i) => lib.exercise[i.exerciseId]?.muscle === muscle && i.rir <= 4)
          .reduce(
            (n, i) =>
              n +
              Math.max(0, i.sets - day.sets.filter((s) => s.exerciseId === i.exerciseId && !s.warmup).length),
            0,
          )
  const low = volume
    .filter(
      (v) =>
        v.sets + leftFor(v.muscle) < v.mev && ['胸', '背阔', '股四头', '中束', '腘绳'].includes(v.muscle),
    )
    .sort((a, b) => a.sets / a.mev - b.sets / b.mev)[0]
  if (
    low &&
    trained >= Math.min(person.frequency, 3) &&
    !deload &&
    !soreJoints.length &&
    phase !== '巅峰周' &&
    !reviewHealth &&
    !losingStrength &&
    !rapid
  ) {
    const suggested =
      lib.exercises.find((e) => e.muscle === low.muscle && e.level === '入门') ??
      lib.exercises.find((e) => e.muscle === low.muscle)
    if (suggested)
      add({
        key: 'low',
        title: low.muscle + '本周练得少',
        simple:
          '核对有没有漏记。确认恢复好后，下次做' +
          suggested.name +
          '可先补 1 组，留 2～3 次余力。' +
          suggested.simple,
        science:
          low.muscle +
          '近 7 日直接工作组 ' +
          low.sets +
          '，今天计划内还剩 ' +
          leftFor(low.muscle) +
          ' 组，合计仍低于起始 MEV 参考 ' +
          low.mev +
          '。复合动作的间接刺激未重复计入。',
        tone: 'blue',
        to: 'programs',
      })
  }
  if (!pause && loggedMeals >= 4 && (adherence ?? 100) < 70)
    add({
      key: 'diet',
      title: '先稳定餐量',
      simple: '把主食称重方式固定，连续一周都用同一套生熟换算。每天先安排好蛋白质来源。',
      science:
        '有记录的 ' +
        loggedMeals +
        ' 天中，' +
        adherentDays +
        ' 天的热量落在目标 ±10% 且蛋白质达到目标 90%。漏记不作零摄入。',
      tone: 'gold',
      to: 'nutrition',
    })
  if (phase === '巅峰周' && !pause) {
    const entry = lib.peakPlan.find((e) => e.offset === -daysLeft)
    const plan = entry && { ...entry, ...peakDetail(profile, lib, date).override }
    if (look && look.title !== '先补记录')
      add({
        key: 'stage-look',
        title: look.title,
        simple: look.simple,
        science: look.science,
        tone: look.tone,
        to: 'peak',
      })
    if (plan)
      add({
        key: 'stage',
        title: plan.name,
        simple:
          deload || soreJoints.length || reviewHealth
            ? '优先休息。按日历复查状态，维持平时的饮水与调味。'
            : plan.simple,
        science: plan.science,
        tone: 'gold',
        to: 'peak',
      })
    else
      add({
        key: 'stage',
        title: '保持已经演练过的节奏',
        simple: '先核对比赛日期。减少疲劳，维持平常饮水、调味和熟悉的餐食。',
        science: '仅比赛前 7 天到比赛日启用日历中的饮食与训练递减计划。',
        tone: 'blue',
        to: 'peak',
      })
  }
  if (!alerts.length)
    add({
      key: 'steady',
      title: dayType === '休息' ? '留一天恢复' : '节奏稳定',
      simple:
        dayType === '休息'
          ? '照常吃饭，散步放松。明天再看状态。'
          : readinessText === '可尝试进阶'
            ? '按今天的计划热身，逐项查看上次各组的完成情况，再按动作建议决定是否进阶。'
            : confidence !== '充足'
              ? '先补记睡眠、疲劳和关节感受，今天先不追重量。'
              : '按表完成动作，保持完整幅度和计划余力。',
      science:
        '战备 ' +
        readiness +
        ' 分，周均体重变化 ' +
        signed(rate, 2) +
        '%，可比动作估算力量变化 ' +
        signed(strength) +
        '%。缺失指标不参与趋势推断。',
      tone: 'green',
      to: dayType === '休息' ? 'recovery' : 'workout',
    })
  return {
    plan,
    session,
    sessionIndex,
    dayType,
    phase,
    week,
    daysLeft,
    weight,
    series,
    avg,
    previousAvg,
    rate,
    slope,
    waistDelta,
    measured,
    strength,
    rirDelta,
    adherence,
    loggedMeals,
    adherentDays,
    volume,
    sleep,
    steps,
    target,
    intake,
    readiness,
    confidence,
    readinessText,
    reasons,
    alerts,
    deload,
    pause,
    plateau,
    soreJoints,
    swaps,
    days7,
    days14,
  }
}

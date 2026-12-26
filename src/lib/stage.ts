import type { Day, Library, PeakLog, Profile, Tone, Phase, Target } from '@/types'
import { addDays, clamp, diffDays, getDay, lastWeight, round, signed } from './time'
import { targetsFor, energy } from './diet'

export interface LookResult {
  title: '先补记录' | '偏干瘪' | '饱满清晰' | '线条偏软' | '信号不一致' | '先查安全'
  en: string
  simple: string
  science: string
  tone: Tone
  delta?: number
}
export function assessLook(log: PeakLog, current?: number, previous?: number, unsafe = false): LookResult {
  if (unsafe)
    return {
      title: '先查安全',
      en: 'Pause',
      simple: '先停止训练和临时调整。处理异常读数或不适，必要时及时求助医护。',
      science: '安全提醒优先。外观并不能显示血糖、电解质或循环是否正常。',
      tone: 'red',
    }
  const { fullness, retention, vascularity } = log
  if (
    !current ||
    !previous ||
    !Number.isFinite(current + previous) ||
    current <= 0 ||
    previous <= 0 ||
    !fullness ||
    !retention ||
    !vascularity
  ) {
    return {
      title: '先补记录',
      en: 'Check-in',
      simple: '补齐两天同条件的晨重，给血管清晰度、肌肉饱满度和持水感各打一次分。',
      science: '资料不全时不做外观分类。尽量在同一位置、同一光线、未充血状态下比较。',
      tone: 'blue',
    }
  }
  const delta = (current / previous - 1) * 100
  const detail =
    '晨重变化 ' +
    signed(delta, 2) +
    '%，血管 ' +
    vascularity +
    '/5，饱满 ' +
    fullness +
    '/5，持水感 ' +
    retention +
    '/5。'
  if (Math.abs(delta) >= 2)
    return {
      delta,
      title: '先查安全',
      en: 'Pause',
      simple: '今天体重变动较大。先核对秤和称重条件，保持平常饮水调味，持续异常或伴不适请联系医护。',
      science: detail + '单日变动绝对值达到 2% 时先复核。此处是保守分流线，不能据此估算脱水程度。',
      tone: 'red',
    }
  if (fullness >= 4 && vascularity >= 4 && retention <= 2 && Math.abs(delta) <= 1)
    return {
      delta,
      title: '饱满清晰',
      en: 'Full & Dry',
      simple: '维持演练过的餐量和作息。短时间走一轮造型，结束后休息，不追求额外干度。',
      science:
        detail +
        '饱满和血管评分都至少 4 分、持水感不超过 2 分且晨重变化不超过 1%。该模式只描述外观，不能证明电解质状态。',
      tone: 'green',
    }
  if (fullness <= 2 && retention <= 2 && delta <= -0.25 && vascularity >= 3)
    return {
      delta,
      title: '偏干瘪',
      en: 'Flat',
      simple: '先照常吃一顿熟悉的正餐，休息后在同样光线下再看。今天不加有氧，不临时猛充碳。',
      science:
        detail +
        '较轻的晨重与低饱满感同时出现，可能受糖原、进食量和疲劳影响。血管清晰度也会受环境温度影响，不能据此计算需要补多少糖或水。',
      tone: 'gold',
    }
  if (retention >= 4 && vascularity <= 3 && delta >= 0.25 && fullness >= 3)
    return {
      delta,
      title: '线条偏软',
      en: 'Spilled Over',
      simple: '先停下额外加餐的计划，回到排练过的日程。照常喝水、调味，复查腹胀、灯光和睡眠。',
      science:
        detail +
        '持水感高、线条变淡与体重小幅上升可以同时出现，也可能来自肠道内容物和光线。无法判断皮下含水量，不据此限水、限盐或用利尿剂。',
      tone: 'gold',
    }
  return {
    delta,
    title: '信号不一致',
    en: 'Recheck',
    simple: '先不动饮食和训练安排。固定灯光、机位和姿势，下一次同条件打卡再比较。',
    science: detail + '变化不符合单一外观模式。睡眠、压力、环境温度、胃肠内容物和姿势都可影响观察。',
    tone: 'blue',
  }
}
// A manually selected date always wins. Only an actual contest goal
// transitions automatically. A general fat-loss block has no stage week.
export function phaseAt(profile: Profile, date: string): Phase {
  const logged = getDay(profile, date).phase
  if (logged) return logged
  const { phase, show, goal } = profile.person
  const remaining = diffDays(show, date)
  if (goal === '备赛' && (phase === '备赛' || phase === '巅峰周')) {
    if (remaining < 0) return '恢复'
    if (remaining <= 7) return '巅峰周'
  }
  return phase
}
export function fatAt(profile: Profile, date: string) {
  const recent = profile.days
    .filter((d) => d.date <= date && d.bodyFat !== undefined)
    .sort((a, b) => b.date.localeCompare(a.date))[0]
  return recent?.bodyFat ?? profile.person.bodyFat
}
export function peakTarget(profile: Profile, lib: Library, date: string, asOf = date): Target {
  const anchor = addDays(profile.person.show, -7)
  const reference = asOf < date ? asOf : date
  const weight = lastWeight(profile, reference < anchor ? reference : anchor)
  const base = targetsFor({ ...profile.person, bodyFat: fatAt(profile, reference) }, weight, '休息', '巅峰周')
  const dayOffset = diffDays(date, profile.person.show)
  const entry = lib.peakPlan.find((p) => p.offset === dayOffset)
  const factor = base.protected ? 1 : clamp(entry?.carbFactor ?? 1, 0.8, 1.2)
  const carbs = Math.round(base.carbs * factor)
  const kcal = energy({ ...base, carbs })
  return { ...base, carbs, kcal, fiber: Math.round(kcal * 0.014) }
}
export function peakCalendar(profile: Profile, lib: Library, date: string) {
  return lib.peakPlan.map((entry) => {
    const when = addDays(profile.person.show, entry.offset),
      day = getDay(profile, when)
    const base = peakTarget(profile, lib, when, date)
    return {
      ...entry,
      date: when,
      selected: date === when,
      day,
      carbs: base.carbs,
      sodium: base.sodium,
      potassium: base.potassium,
      water: base.water,
      protected: base.protected,
      difference: diffDays(when, date),
      change: base.protected ? 0 : round((entry.carbFactor - 1) * 100, 0),
    }
  })
}
export function previousMorning(days: Day[], date: string) {
  return days.find((d) => d.date === addDays(date, -1))?.weight
}

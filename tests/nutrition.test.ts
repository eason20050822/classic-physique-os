import { describe, expect, it } from 'vitest'
import { demo, lib } from '@/data'
import { menus } from '@/data/menu'
import { assess, targetAt } from '@/lib/brain'
import { intakeFor, mealInProgress, mealMacros, rawGrams, targetsFor } from '@/lib/diet'
import { energyBalance } from '@/lib/energy'
import {
  buildMenu,
  convertedWeight,
  equivalent,
  groupedMenu,
  mealTotal,
  menuDeviation,
  swaps,
} from '@/lib/mealPlan'
import { weeklyReport } from '@/lib/report'
import { peakCalendar } from '@/lib/stage'
import { addDays, emptyDay } from '@/lib/time'
import { DaySchema } from '@/types'
import type { Macros, Meal, Person, Profile, Target } from '@/types'
import { profile } from './support/fixture'

const date = '2026-09-15'
const peak = '2026-11-16'
function trial(changes: Partial<Person> = {}): Profile {
  const p = structuredClone(profile)
  p.person = { ...p.person, height: 180, weight: 80, age: 30, activity: 1.6, maintenance: 2500, ...changes }
  p.days = [{ ...emptyDay(date), dayType: '推' }]
  return p
}
function summary(protein: number, carbs: number, fat: number): Macros {
  return { protein, carbs, fat, sodium: 2300, potassium: 3400, fiber: 30 }
}
function closed(t: Target) {
  expect(t.kcal).toBe(4 * (t.protein + t.carbs) + 9 * t.fat)
  expect(t.fiber).toBe(Math.round((14 * t.kcal) / 1000))
}

describe('从个人档案到当日餐量', () => {
  it('按 Mifflin 简化式核算两性静息值，手填维持量优先', () => {
    const p = trial({ maintenance: undefined })
    expect(targetAt(p, date, lib)).toMatchObject({ rmr: 1780, tdee: 2848 })
    p.person.sex = '女'
    expect(targetAt(p, date, lib)).toMatchObject({ rmr: 1614, tdee: 2582 })
    p.person.maintenance = 2400
    expect(targetAt(p, date, lib)).toMatchObject({ rmr: 1614, tdee: 2400 })
    p.days.push({ ...emptyDay('2026-09-16'), weight: 86, bodyFat: 15 })
    expect(targetAt(p, date, lib)).toMatchObject({ rmr: 1614, protected: false })
    expect(targetAt(p, '2026-09-16', lib)).toMatchObject({ rmr: 1674, protected: true })
  })

  // 维持 2500，备赛预算 2200。腿日加 137.5，休息日减 112.5，再配成整克。
  it.each([
    ['推', '中碳', 242, 2202],
    ['腿', '高碳', 276, 2338],
    ['全身', '高碳', 276, 2338],
    ['休息', '低碳', 214, 2090],
  ] as const)('手动切至 %s，训练和饮食共用同一日类型', (type, cycle, carbs, kcal) => {
    const p = trial()
    p.days[0].dayType = type
    const b = assess(p, date, lib)
    expect(b.dayType).toBe(type)
    expect(b.target).toMatchObject({ cycle, protein: 160, fat: 66, carbs, kcal })
    closed(b.target)
  })

  it('区分增肌盈余、塑形维持与赛后恢复，恢复期关闭训练日差异', () => {
    const p = trial({ phase: '增肌', goal: '增肌' })
    expect(targetAt(p, date, lib)).toMatchObject({ protein: 144, fat: 68, carbs: 366, kcal: 2652 })
    p.person.goal = '塑形'
    expect(targetAt(p, date, lib)).toMatchObject({ kcal: 2502, cycle: '中碳' })
    p.person.goal = '备赛'
    p.person.phase = '备赛'
    const after = '2026-11-23'
    p.days.push({ ...emptyDay(after), dayType: '腿' })
    expect(targetAt(p, after, lib)).toMatchObject({ phase: '恢复', cycle: '平衡', kcal: 2502 })
  })

  it.each([
    [180, 59.93, true],
    [180, 59.94, false], // BMI 恰好 18.5
    [165, 108.9, false], // BMI 恰好 40
    [165, 108.91, true],
  ] as const)('BMI 边界 %i cm / %f kg 的保护状态', (height, weight, protect) => {
    const p = trial({ height, weight })
    expect(targetAt(p, date, lib).protected).toBe(protect)
  })

  it.each([
    ['男', 19, 12, true],
    ['男', 20, 8, false],
    ['男', 20, 7.99, true],
    ['女', 20, 17, false],
    ['女', 20, 16.99, true],
  ] as const)('%s，%i 岁，体脂 %f%%，保护时不分高低碳', (sex, age, bodyFat, protect) => {
    const { person } = trial({ sex, age, bodyFat })
    const rest = targetsFor(person, 80, '休息')
    const legs = targetsFor(person, 80, '腿')
    expect(rest.protected).toBe(protect)
    expect(legs.protected).toBe(protect)
    if (protect) {
      expect(rest).toEqual(legs)
      expect(rest.cycle).toBe('平衡')
      expect(rest.kcal).toBeGreaterThanOrEqual(2500)
    } else {
      expect(rest.carbs).toBeLessThan(legs.carbs)
    }
  })

  it.each([date, peak])('维持量填得过低时，%s 整克取整和峰周系数不能穿过静息下限', (when) => {
    const t = targetAt(trial({ maintenance: 1200 }), when, lib)
    expect(t).toMatchObject({ rmr: 1780, tdee: 1780 })
    expect(t.kcal).toBeGreaterThanOrEqual(1780)
    expect(t.kcal).toBeLessThan(1784)
    closed(t)
  })

  it('保护期预算整除有余数时，取整后的能量仍达到维持量', () => {
    const p = trial({ bodyFat: 7.5, maintenance: 2503 })
    for (const when of [date, peak]) {
      const t = targetAt(p, when, lib)
      expect(t.protected).toBe(true)
      expect(t.kcal).toBeGreaterThanOrEqual(2503)
      expect(t.kcal).toBeLessThan(2507)
      closed(t)
    }
  })

  it('巅峰周配比沿用赛前第七天基准，最新晨重越界即暂停调碳，回看前一天无泄漏', () => {
    const p = trial({ weight: 60.1, bodyFat: 12 })
    const anchor = '2026-11-15'
    p.days = [
      { ...emptyDay(anchor), weight: 60.1 },
      { ...emptyDay(peak), weight: 59.8 },
    ]
    const at = (asOf: string) => peakCalendar(p, lib, asOf).find((entry) => entry.date === peak)
    expect(at(anchor)).toMatchObject({ change: -3, protected: false, carbs: 362 })
    expect(at(peak)).toMatchObject({ change: 0, protected: true, carbs: 373 })
    const t = targetAt(p, peak, lib)
    expect(t).toMatchObject({ phase: '巅峰周', protected: true, kcal: 2500, carbs: 373 })
    closed(t)
    const alerts = assess(p, peak, lib).alerts
    expect(alerts.some((a) => a.key === 'protect')).toBe(true)
    expect(
      alerts
        .filter((a) => a.key === 'stage')
        .map((a) => a.title + a.simple)
        .join(''),
    ).not.toMatch(/微调主食|略减一点/)
  })

  it('静息下限使碳水保持原量时，峰周日历显示实际变化为零', () => {
    const calendar = peakCalendar(trial({ maintenance: 1200 }), lib, peak)
    const base = calendar.find((entry) => entry.offset === -7)!
    expect(calendar.find((entry) => entry.offset === -6)).toMatchObject({ carbs: base.carbs, change: 0 })
  })
})

const rice: Meal = { id: 'rice-a', foodId: 'rice', meal: 1, cooked: true, grams: 240, yieldFactor: 2.4 }
const chicken: Meal = { id: 'meat-a', foodId: 'chicken', meal: 3, cooked: true, grams: 120, yieldFactor: 0.6 }
const oil: Meal = { id: 'oil-a', foodId: 'olive-oil', meal: 3, cooked: false, grams: 8 }

describe('真实食材、换算与分餐', () => {
  it('批次出成率优先，干米 100 g、生鸡胸 200 g 和食盐 0.5 g 分清克与毫克', () => {
    expect(rawGrams(rice, lib.food.rice)).toBe(100)
    expect(convertedWeight(chicken, lib.food.chicken, false)).toBe(200)
    expect(convertedWeight({ ...chicken, cooked: false, grams: 200 }, lib.food.chicken, true, 0.6)).toBe(120)
    expect(rawGrams({ ...rice, yieldFactor: undefined }, lib.food.rice)).toBe(96)
    const salt = { ...oil, id: 'salt-a', foodId: 'salt', grams: 0.5 }
    const n = mealTotal([rice, chicken, salt], lib)
    expect(n).toMatchObject({ carbs: 79.95, protein: 52.13, fat: 5.9, fiber: 1.3, kcal: 581.42 })
    expect(n.sodium).toBeCloseTo(288.79, 8)
    expect(n.potassium).toBeCloseTo(783.04, 8)
  })

  it.each([
    ['carbs', rice, 'potato', 457.1, 374.8, 79.95],
    ['protein', chicken, 'cod', 252.7, 197.1, 45],
    ['fat', oil, 'almond', 16, 16, 8],
  ] as const)('按 %s 等量替换，保留餐次和编号，切换到新食材出成率', (key, m, id, raw, cooked, value) => {
    const from = lib.food[m.foodId],
      to = lib.food[id]
    const candidate = swaps(m, lib, key).find((row) => row.food.id === id)
    expect(candidate?.next).toEqual({ id: m.id, foodId: id, meal: m.meal, cooked: false, grams: raw })
    const next = equivalent(m, from, to, key, true)
    expect(next).toEqual({ id: m.id, foodId: id, meal: m.meal, cooked: true, grams: cooked })
    const actual = mealMacros(next!, to)
    expect(actual[key]).toBeCloseTo(value, 1)
    expect(actual.kcal).not.toBe(mealMacros(m, from).kcal)
  })

  it('拒绝无目标宏量和超出记录上限的替换', () => {
    expect(equivalent(rice, lib.food.rice, lib.food.salt, 'carbs')).toBeUndefined()
    expect(equivalent(chicken, lib.food.chicken, lib.food.rice, 'carbs')).toBeUndefined()
    expect(equivalent({ ...oil, grams: 80 }, lib.food['olive-oil'], lib.food.potato, 'fat')).toBeUndefined()
  })

  it.each(menus)('$name 的六餐合并成五餐保留全部食材，计划与实吃相互独立', (theme) => {
    const snapshot = structuredClone(theme)
    const contents = (n: 5 | 6) => groupedMenu(theme, n).flatMap((r) => r.items)
    expect(contents(5)).toEqual(contents(6))
    const p = trial()
    const target = targetAt(p, date, lib)
    for (const count of [5, 6] as const) {
      const menu = buildMenu(theme.id, count, target, lib)
      expect(menuDeviation(mealTotal(menu, lib), target)).toBeLessThan(0.02)
      const d = DaySchema.parse({ ...p.days[0], menu, mealCount: count })
      expect(menu.map((m) => m.foodId)).toEqual(contents(count).map(([id]) => id))
      expect(new Set(menu.map((m) => m.meal)).size).toBe(count)
      expect(intakeFor(d, lib)).toBeUndefined()
      d.meals = structuredClone(menu.filter((m) => m.meal !== count))
      expect(mealInProgress(d, '2026-09-16')).toBe(true)
      d.meals.push(...structuredClone(menu.filter((m) => m.meal === count)))
      expect(mealInProgress(d)).toBe(false)
      expect(intakeFor(d, lib)).toEqual(mealTotal(menu, lib))
    }
    expect(theme).toEqual(snapshot)
  })

  it('高需求下单看总热量会漏报碳水短缺，应采用四项最大相对偏差', () => {
    const p = trial({
      height: 190,
      age: 22,
      weight: 110,
      activity: 2.3,
      maintenance: undefined,
      phase: '增肌',
    })
    p.days[0].dayType = '腿'
    const t = targetAt(p, date, lib)
    expect(t).toMatchObject({ kcal: 5599, protein: 198, carbs: 880, fat: 143 })
    const actual = mealTotal(buildMenu('ovo', 6, t, lib), lib)
    expect(Math.abs(actual.kcal - 5599)).toBeLessThan(0.03 * 5599)
    expect(actual.carbs).toBeLessThan(0.97 * 880)
    expect(menuDeviation(actual, t)).toBeCloseTo((880 - actual.carbs) / 880, 9)
    expect(menuDeviation(actual, t)).toBeGreaterThan(0.03)
  })
  it('手填较高维持量时，五餐和六餐均能识别份量受限的草稿', () => {
    const p = trial({ height: 188, age: 25, weight: 85, maintenance: 6000, phase: '增肌' })
    p.days[0].dayType = '腿'
    const t = targetAt(p, date, lib)
    expect(t.kcal).toBe(6691)
    for (const count of [5, 6] as const) {
      const actual = mealTotal(buildMenu('ovo', count, t, lib), lib)
      expect(actual.kcal).toBeLessThan(0.8 * 6691)
      expect(menuDeviation(actual, t)).toBeGreaterThan(0.2)
    }
  })
})

describe('运动净消耗与周报', () => {
  // 80 kg 训练者一小时消耗扣除静息，另扣日常有氧基准 50 kcal。
  it.each([
    ['LISS', 200, 2650],
    ['爬坡', 344, 2794],
    ['椭圆机', 320, 2770],
    ['骑行', 384, 2834],
    ['慢跑', 480, 2930],
    ['其他', 200, 2650],
    [undefined, 200, 2650],
  ] as const)('一小时 %s 有氧按净值修正，步数不重复加算', (cardio, net, out) => {
    const p = trial()
    const d = p.days[0]
    d.macros = summary(140, 225, 60)
    d.recovery = { cardio, minutes: 60, steps: 18000 }
    expect(energyBalance(p, d, lib)).toMatchObject({ intake: 2000, cardio: net, out, deficit: out - 2000 })
    d.recovery.steps = 0
    expect(energyBalance(p, d, lib)?.out).toBe(out)
  })

  it('未填时长、明确零分钟和实际训练三种口径分开，使用截至当天的最近晨重', () => {
    const p = trial({ frequency: 4 })
    const d = p.days[0]
    p.days.push({ ...emptyDay('2026-09-16'), weight: 86 }, { ...emptyDay('2026-09-14'), weight: 84 })
    d.macros = summary(150, 340, 80) // 2680 kcal
    expect(energyBalance(p, d, lib)).toMatchObject({ out: 2500, deficit: -180 })
    // 84 kg，四次 50 分钟的力量周基准摊到每天 100 kcal，轻有氧基准 52.5 kcal。
    d.recovery = { trainingMinutes: 0 }
    expect(energyBalance(p, d, lib)?.out).toBe(2400)
    d.recovery.minutes = 0
    expect(energyBalance(p, d, lib)?.out).toBe(2348)
    d.recovery = { trainingMinutes: 60, cardio: '骑行', minutes: 30 }
    expect(energyBalance(p, d, lib)).toMatchObject({ training: 210, cardio: 202, out: 2759, deficit: 79 })
    p.person.maintenance = 1800
    d.recovery = { trainingMinutes: 0, minutes: 0 }
    expect(energyBalance(p, d, lib)?.out).toBe(1820)
  })

  it.each([undefined, 5, 6] as const)('共 %s 餐时，第六餐残留不能替代漏记的第五餐', (mealCount) => {
    const p = trial()
    const d = p.days[0]
    d.mealCount = mealCount
    d.meals = [1, 2, 3, 4, 6].map((meal) => ({
      id: 'grain-' + meal,
      foodId: 'rice',
      grams: 30,
      cooked: false,
      meal,
    }))
    expect(mealInProgress(d)).toBe(true)
    expect(energyBalance(p, d, lib)).toBeUndefined()
    const b = assess(p, '2026-09-16', lib)
    expect(b.loggedMeals).toBe(0)
    expect(b.adherence).toBeUndefined()
    const report = weeklyReport(p, '2026-09-16', b, lib)
    expect(report.kcal).toBeUndefined()
    expect(report.meanDeficit).toBeUndefined()
    expect(report.protein).toBeUndefined()
    d.meals.push({ ...rice, meal: 5 })
    expect(mealInProgress(d)).toBe(false)
  })

  it('周均只纳入窗口内已完成日，未完成摄入仍实时可见，活动分钟单独统计', () => {
    const p = trial()
    const d = p.days[0]
    d.meals = [structuredClone(rice)]
    d.recovery = { minutes: 20 }
    const prior = { ...emptyDay('2026-09-14'), meals: [structuredClone(chicken)], foodComplete: false }
    p.days.push(
      { ...emptyDay('2026-09-08'), macros: summary(250, 550, 100) },
      { ...emptyDay('2026-09-16'), macros: summary(250, 550, 100) },
      { ...emptyDay('2026-09-09'), macros: summary(140, 225, 60) },
      { ...emptyDay('2026-09-10'), macros: summary(150, 340, 80), recovery: { minutes: 0 } },
      { ...emptyDay('2026-09-11'), menu: [structuredClone(oil)] },
      prior,
    )
    const b = assess(p, date, lib)
    expect(b.intake?.kcal).toBe(354.26)
    expect(b.loggedMeals).toBe(2)
    // 全天汇总两日 2000 和 2680 kcal，缺口分别为 +500 与 -230。
    expect(weeklyReport(p, date, b, lib)).toMatchObject({
      start: '2026-09-09',
      end: date,
      protein: 145,
      kcal: 2340,
      meanDeficit: 135,
      cardio: 20,
      cardioDays: 2,
    })
    prior.foodComplete = true
    const changed = assess(p, date, lib)
    expect(changed.loggedMeals).toBe(3)
    expect(weeklyReport(p, date, changed, lib).kcal).toBeCloseTo((4680 + 227.16) / 3, 8)
  })

  it('五餐自选计划只记两餐仍在进行，旧版两餐计划按其指定餐次判断', () => {
    const p = trial()
    const d = p.days[0]
    const meal = { id: 'grain-1', foodId: 'rice', grams: 30, cooked: false, meal: 1 }
    d.menu = [meal]
    d.meals = [{ ...meal }, { ...meal, id: 'grain-2', meal: 2 }]
    d.mealCount = 5
    expect(assess(p, date, lib)).toMatchObject({ loggedMeals: 0, intake: { kcal: 212.56 } })
    expect(energyBalance(p, d, lib)).toBeUndefined()
    delete d.mealCount
    d.menu = structuredClone(d.meals)
    expect(assess(p, date, lib).loggedMeals).toBe(1)
    expect(energyBalance(p, d, lib)?.intake).toBe(212.56)
  })

  it('模拟赛季 10 月 21 日共六餐只记前四餐，次日仍不摊入周均', () => {
    const p = structuredClone(demo)
    const day = '2026-10-21'
    const b = assess(p, day, lib)
    expect(b).toMatchObject({ loggedMeals: 6, adherentDays: 5, intake: { kcal: 1911.46 } })
    // 10 月 15 日至 20 日，按原始成分表和逐日汇总复算，摄入合计 16707.54 kcal。
    const report = weeklyReport(p, day, b, lib)
    expect(report.kcal).toBeCloseTo(16707.54 / 6, 8)
    expect(report.protein).toBeCloseTo(1061.5831 / 6, 8)
    expect(report.meanDeficit).toBeCloseTo(2411 / 6, 8)
    const next = '2026-10-22'
    const later = assess(p, next, lib)
    expect(later.loggedMeals).toBe(6)
    expect(weeklyReport(p, next, later, lib).kcal).toBeCloseTo((16707.54 - 2585 + 2521) / 6, 8)
  })
})

function steady(maintenance: number, macros: Macros) {
  const p = trial({ weight: 73, maintenance })
  p.days = Array.from({ length: 14 }, (_, i) => ({
    ...emptyDay(addDays(date, i - 13)),
    weight: 73,
    dayType: '推',
    measurements: { waist: 81 },
    recovery: { sleep: 8, quality: 5, soreness: 1, fatigue: 1, stress: 1, pain: { 膝: 0 }, steps: 10500 },
    macros: structuredClone(macros),
  }))
  return p
}
function plateau(p: Profile) {
  const b = assess(p, date, lib)
  expect(b.plateau).toBe(true)
  const advice = b.alerts.find((a) => a.key === 'plateau')
  const task = weeklyReport(p, date, b, lib).tasks.find((a) => a.id === 'week-plateau')
  expect(advice).toBeDefined()
  expect(task?.task).toBe(advice?.simple)
  return { b, text: advice!.simple }
}
describe('每日目标、达标率和平台期决策', () => {
  it.each([
    [2500, 2200, 323.99, 2419.96, 1],
    [2500, 2200, 324, 2420, 1],
    [2500, 2200, 324.01, 2420.04, 0],
    [2116, 1864, 138.39, 1677.56, 0],
    [2116, 1864, 138.4, 1677.6, 1],
    [2116, 1864, 138.41, 1677.64, 1],
  ] as const)(
    '维持 %i，热量目标 %i，碳水 %f g，正负 10%% 两端均含等号',
    (maintenance, target, carbs, kcal, count) => {
      const p = trial({ weight: 73, maintenance })
      p.days[0].macros = summary(146, carbs, 60)
      const b = assess(p, date, lib)
      expect(b.target.kcal).toBe(target)
      expect(b.intake?.kcal).toBe(kcal)
      expect(b.adherentDays).toBe(count)
    },
  )

  it.each([
    [128.69, 0],
    [128.7, 1],
    [128.71, 1],
  ] as const)('蛋白质 %f g 与 143 g 目标的 90%% 比较', (protein, count) => {
    const p = trial({ weight: 71.5 })
    p.days[0].macros = summary(protein, 270, 65)
    const b = assess(p, date, lib)
    expect(b.target.protein).toBe(143)
    expect(b.adherentDays).toBe(count)
  })

  it('逐日核对训练日类型和阶段，所选日的目标不能覆盖之前六天', () => {
    const p = trial()
    p.days.push(
      { ...emptyDay('2026-09-12'), dayType: '休息', macros: summary(160, 180, 60) }, // 1900 对 2090
      { ...emptyDay('2026-09-13'), dayType: '腿', macros: summary(160, 345, 60) }, // 2560 对 2338
      { ...emptyDay('2026-09-14'), dayType: '推', phase: '增肌', macros: summary(144, 366, 68) }, // 2652
    )
    const b = assess(p, date, lib)
    expect(b.target.kcal).toBe(2202)
    expect(b).toMatchObject({ loggedMeals: 3, adherentDays: 3, adherence: 100 })
  })

  it('完整日 5/6 达标，补记一日变 5/7，撤回后周报与建议还原', () => {
    const p = steady(2500, summary(146, 324, 60))
    p.days[7].macros = summary(146, 325, 60)
    const last = p.days[13]
    delete last.macros
    last.meals = [structuredClone(rice)]
    const before = plateau(p)
    expect(before.b).toMatchObject({ loggedMeals: 6, adherentDays: 5 })
    expect(before.b.adherence).toBeCloseTo(83.333333, 5)
    expect(before.text).toContain('休息日')
    last.foodComplete = true
    const finished = plateau(p)
    expect(finished.b).toMatchObject({ loggedMeals: 7, adherentDays: 5 })
    expect(finished.b.adherence).toBeCloseTo(71.428571, 5)
    expect(finished.text).toContain('补齐')
    last.foodComplete = false
    expect(plateau(p).text).toBe(before.text)
  })

  it('训练日预算充足但休息日再少 15 g 碳水会低于静息值时，建议和周报均维持', () => {
    const p = steady(2100, summary(146, 181, 60))
    const { b, text } = plateau(p)
    expect(b.target).toMatchObject({ rmr: 1710, kcal: 1848 })
    expect(targetsFor(p.person, 73, '休息').kcal).toBe(1756)
    expect(text).toContain('维持')
    expect(text).not.toContain('少 15')
  })
})

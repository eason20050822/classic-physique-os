import { describe, expect, it } from 'vitest'
import { lib } from '@/data'
import { labFlags, markers } from '@/data/health'
import { buildReview, readiness } from '@/features/coach/review'
import { exportText } from '@/features/coach/text'
import { primaryAction, trainingStatus } from '@/features/dashboard/session'
import { change, plotSeries, samples, windowStart } from '@/features/health/historySeries'
import {
  clearedDay,
  groups,
  hasRecord,
  primaryMetric,
  rangeLabel,
  readDraft,
  recordDays,
} from '@/features/health/records'
import { heat, historyDays, mergeRecovery } from '@/features/recovery/model'
import { assess } from '@/lib/brain'
import { weeklyReport } from '@/lib/report'
import { assessLook } from '@/lib/stage'
import { coachSummary } from '@/lib/summary'
import { emptyDay } from '@/lib/time'
import { prescription } from '@/lib/training'
import { DaySchema, HealthSchema, labKeys } from '@/types'
import type { Day, Health, LabKey, Recovery } from '@/types'
import { item, lib as fixtureLib, profile as fixture } from './support/fixture'

const date = '2026-10-21'
const stage = '2026-11-17'
const rested: Recovery = {
  sleep: 8,
  quality: 4,
  fatigue: 2,
  stress: 2,
  soreness: 2,
  pain: { 肩: 0, 肘: 0, 腕: 0, 下背: 0, 膝: 0, 踝: 0 },
}
const dayAt = (when: string, patch: Partial<Day> = {}): Day => ({ ...emptyDay(when), ...patch })

// 每天同一节四组下拉，固定原本应该训练的日子，避免轮休掩盖警报。
function scenario(change: Partial<Day> = {}, history: Day[] = [], when = date) {
  const profile = structuredClone(fixture)
  const plan = structuredClone(fixtureLib.programs[0])
  profile.person.programId = plan.id = 'health-test'
  profile.programs = [plan]
  const day = dayAt(when, { recovery: structuredClone(rested), ...change })
  profile.days = [day, ...structuredClone(history)]
  const brain = assess(profile, when, lib)
  const action = primaryAction(brain, trainingStatus(brain, day), false)
  const rx = prescription(item, profile, when, lib, brain)
  const report = weeklyReport(profile, when, brain, lib)
  const review = buildReview({ profile, day, date: when, lib, brain })
  return { profile, day, brain, action, rx, report, review }
}

// 单位、允许输入范围与可供自填区间比较的样本。上下界是录入限制，不代表临床正常值。
const cases = [
  ['sbp', 'mmHg', 40, 300, 120],
  ['dbp', 'mmHg', 20, 200, 75],
  ['rhr', '次/分', 20, 250, 65],
  ['glucose', 'mmol/L', 0.1, 70, 5],
  ['totalC', 'mmol/L', 0.1, 40, 4],
  ['ldl', 'mmol/L', 0.01, 35, 3],
  ['hdl', 'mmol/L', 0.01, 12, 1.5],
  ['tg', 'mmol/L', 0.01, 150, 2],
  ['alt', 'U/L', 0, 20000, 20],
  ['ast', 'U/L', 0, 20000, 22],
  ['creatinine', 'μmol/L', 5, 5000, 82],
  ['egfr', 'mL/min/1.73m²', 1, 250, 90],
  ['testosterone', 'nmol/L', 0, 300, 15],
  ['estradiol', 'pmol/L', 0, 10000, 82],
  ['tsh', 'mIU/L', 0, 500, 2],
] as const satisfies ReadonlyArray<readonly [LabKey, string, number, number, number]>

describe('体检项目与本次报告的参考限', () => {
  it('15 项各出现一次，四组的名称、备注和单位一一对应', () => {
    const keys = cases.map(([key]) => key)
    expect(labKeys).toEqual(keys)
    expect(Object.keys(markers).sort()).toEqual([...keys].sort())
    expect(groups.map(({ name, keys }) => [name, keys.length])).toEqual([
      ['心血管', 3],
      ['代谢', 5],
      ['肝肾', 4],
      ['激素', 3],
    ])
    expect(groups.flatMap((g) => g.keys)).toEqual(keys)
    expect(new Set(keys.map((k) => markers[k].name)).size).toBe(15)
    expect(keys.every((k) => markers[k].note.trim())).toBe(true)
  })

  it.each(cases)('%s 单位 %s，录入极值、单侧越界与闭区间', (key, unit, min, max, sample) => {
    expect(markers[key].unit).toBe(unit)
    for (const value of [min, max]) {
      const parsed = readDraft(emptyDay(date), { [key]: { value: String(value) } })
      expect(parsed.errors).toEqual({})
      expect(parsed.health).toEqual({ [key]: value })
    }
    for (const value of [min - 0.001, max + 0.001, NaN, Infinity]) {
      expect(HealthSchema.safeParse({ [key]: value }).success).toBe(false)
      expect(readDraft(emptyDay(date), { [key]: { value: String(value) } }).errors[key]?.field).toBe('value')
    }
    const compare = (bounds: { low?: number; high?: number }) =>
      labFlags(dayAt(date, { health: { [key]: sample }, labRanges: { [key]: bounds } }), '女')
    expect(compare({ low: sample, high: sample })).toEqual([])
    expect(compare({ low: sample + 0.01 })).toMatchObject([
      { key, urgent: false, message: expect.stringContaining('下限') },
    ])
    expect(compare({ high: sample - 0.01 })).toMatchObject([
      { key, urgent: false, message: expect.stringContaining('上限') },
    ])
  })

  it('同次自填范围替代常规筛查，空区间恢复筛查，下一次不继承', () => {
    const health = { sbp: 130, dbp: 80, rhr: 101, glucose: 5.6, totalC: 5, hdl: 1, egfr: 59.99 }
    const labRanges = {
      sbp: { high: 130 },
      dbp: { high: 80 },
      rhr: { high: 101 },
      glucose: { high: 5.6 },
      totalC: { high: 5 },
      hdl: { low: 1 },
      egfr: { low: 59.99 },
    }
    expect(labFlags(dayAt('2026-10-20', { health, labRanges }), '男')).toEqual([])
    const flags = labFlags(dayAt(date, { health, labRanges: { egfr: {} } }), '男')
    expect(flags.map((f) => f.key)).toEqual(Object.keys(health))
    expect(flags.every((f) => !f.urgent)).toBe(true)
    expect(flags.find((f) => f.key === 'egfr')?.message).toContain('不能确诊')
  })

  it('无自填区间时区分严格与包含端点的筛查，不拿总胆固醇界值套用到 LDL 等指标', () => {
    const health = { sbp: 129.99, dbp: 79.99, rhr: 40, glucose: 5.59, totalC: 4.99, hdl: 1.2, egfr: 60 }
    expect(labFlags(dayAt(date, { health }), '男')).toEqual([])
    expect(labFlags(dayAt(date, { health }), '女')).toMatchObject([{ key: 'hdl', urgent: false }])
    expect(labFlags(dayAt(date, { health: { rhr: 100, glucose: 3.9, hdl: 1.21 } }), '女')).toEqual([])
    expect(labFlags(dayAt(date, { health: { rhr: 39.99, hdl: 1.01 } }), '男')).toMatchObject([
      { key: 'rhr', urgent: false },
    ])
    expect(
      labFlags(
        dayAt(date, {
          health: {
            ldl: 5,
            tg: 5,
            alt: 50,
            ast: 55,
            creatinine: 95,
            tsh: 3,
            estradiol: 80,
            testosterone: 15,
          },
        }),
        '女',
      ),
    ).toEqual([])
    expect(labFlags(dayAt(date, { labRanges: { tg: { high: 1.5 } } }), '女')).toEqual([])
  })

  it('零值作为实测保留，清空后移除读数、参考限及备注', () => {
    const edit = readDraft(emptyDay(date), {
      alt: { value: '０', low: '０', high: '１２．５' },
      tsh: { value: '.05' },
      notes: '  样本  ',
    })
    expect(edit.errors).toEqual({})
    expect(edit.health).toEqual({ alt: 0, tsh: 0.05, notes: '样本' })
    expect(edit.ranges).toEqual({ alt: { low: 0, high: 12.5 } })
    expect(rangeLabel({ high: 0 })).toBe('≤ 0')
    expect(rangeLabel({ low: 0 })).toBe('≥ 0')
    const day = dayAt(date, { health: edit.health, labRanges: edit.ranges })
    expect(hasRecord(day)).toBe(true)
    expect(primaryMetric(day)).toBe('alt')
    expect(readDraft(day, {})).toMatchObject({ dirty: false, changed: [], removed: [] })
    const clear = readDraft(day, clearedDay())
    expect(clear).toMatchObject({ health: {}, ranges: {}, changed: ['alt', 'tsh'], dirty: true })
    expect(clear.removed).toEqual(['备注', markers.alt.name, markers.tsh.name])
    expect(hasRecord(dayAt(date, { health: clear.health, labRanges: clear.ranges }))).toBe(false)
    expect(day.health?.alt).toBe(0)
  })

  it('拒绝猜测报告限定符、非数字、溢出和倒置参考限', () => {
    for (const value of ['>90', '≤60', '3.4 mmol/L', '–', '0x40', '1e999', '1e-999', '1,500']) {
      expect(readDraft(emptyDay(date), { alt: { value } }).errors.alt?.field, value).toBe('value')
    }
    expect(readDraft(emptyDay(date), { tsh: { low: '0.5', high: '0.4' } }).errors.tsh?.field).toBe('high')
    expect(readDraft(emptyDay(date), { tsh: { low: '-1' } }).errors.tsh?.field).toBe('low')
    expect(readDraft(emptyDay(date), { tsh: { high: '100001' } }).errors.tsh?.field).toBe('high')
    expect(DaySchema.safeParse(dayAt(date, { labRanges: { tsh: { low: 0.5, high: 0.4 } } })).success).toBe(
      false,
    )
  })
})

describe('停练信号在规则、主入口与周报中一致', () => {
  const urgent = [
    ['sbp', 180, 'bp'],
    ['dbp', 120, 'bp'],
    ['glucose', 3.899, 'glucose'],
    ['glucose', 13.9, 'glucose'],
    ['glucose', 16.7, 'glucose'],
    ['sbp', 300, 'bp'],
    ['dbp', 200, 'bp'],
    ['glucose', 0.1, 'glucose'],
    ['glucose', 70, 'glucose'],
  ] as const
  it.each(urgent)('%s = %d 优先自填区间、训练计划与外观建议', (key, value, alert) => {
    const { day, brain, action, rx, report, review } = scenario({
      health: { [key]: value },
      labRanges: { [key]: { low: 0, high: 1000 } },
    })
    expect(labFlags(day, '男')).toMatchObject([{ key, urgent: true }])
    expect(brain).toMatchObject({
      pause: true,
      deload: true,
      swaps: [],
      readiness: 0,
      readinessText: '暂停训练',
    })
    expect(brain.alerts[0]).toMatchObject({ key: alert, tone: 'red', to: 'health' })
    expect(brain.alerts[0].simple).toMatch(/急救/)
    expect(action.route).toBe('health')
    expect(action.play).toBeUndefined()
    expect(rx.tone).toBe('red')
    expect(rx.to).toBe('health')
    expect(rx.simple).toContain('停')
    expect(rx.title + rx.science).not.toMatch(/先避开疼痛|疼痛反馈/)
    expect(report.tasks[0]).toMatchObject({ id: 'week-pause', to: 'health' })
    expect(review.priority[0].key).toBe(alert)
    expect(review.tasks[0].task).toContain('暂停训练')
    expect(coachSummary(brain).instruction).toBe('pause')
  })

  it('低血压与明显偏离的静息心率先复核，单次读数不直接等同紧急事件', () => {
    for (const health of [{ sbp: 89.99 }, { dbp: 59.99 }, { sbp: 40, dbp: 20 }, { rhr: 20 }, { rhr: 250 }]) {
      const { day, brain } = scenario({ health })
      const flags = labFlags(day, '男')
      expect(
        flags.map((f) => f.key),
        JSON.stringify(health),
      ).toEqual(Object.keys(health))
      expect(flags.every((f) => !f.urgent)).toBe(true)
      if (health.rhr) expect(flags[0].message).toContain('急救')
      expect(brain.alerts.map((a) => a.key)).toContain('lab-review')
      expect(brain.readinessText).not.toContain('进阶')
    }
    expect(labFlags(dayAt(date, { health: { sbp: 90, dbp: 60 } }), '男')).toEqual([])
  })

  it('紧急线内邻值仍可触发一般复核，不误报停练', () => {
    const health = { sbp: 179.999, dbp: 119.999, glucose: 13.899 }
    const { day, brain } = scenario({ health })
    expect(labFlags(day, '女').map(({ key, urgent }) => [key, urgent])).toEqual([
      ['sbp', false],
      ['dbp', false],
      ['glucose', false],
    ])
    expect(brain.pause).toBe(false)
    expect(brain.alerts.map((a) => a.key)).toEqual(['lab-review'])
  })

  it('双项血压只合并一次，低血糖、晨重、关节与常规复核均保留，导出无继续训练提示', () => {
    const { brain, action, day, review } = scenario(
      {
        health: { sbp: 180, dbp: 120, glucose: 3.8, alt: 81, notes: '采样私密文字' },
        labRanges: { alt: { high: 50 } },
        weight: 81.6,
        recovery: { ...rested, pain: { 膝: 7 } },
        peak: { fullness: 5, retention: 1, vascularity: 5 },
      },
      [dayAt('2026-11-16', { weight: 80 })],
      stage,
    )
    expect(
      labFlags(day, '男')
        .filter((f) => f.urgent)
        .map((f) => f.key),
    ).toEqual(['sbp', 'dbp', 'glucose'])
    expect(review.priority.map((a) => a.key)).toEqual([
      'bp',
      'glucose',
      'stage-review',
      'joint',
      'lab-review',
    ])
    expect(review.priority[0].simple).toMatch(/1 分钟/)
    expect(review.priority[1].simple).toMatch(/不能吞咽|无法吞咽/)
    expect(review.priority[1].simple).toMatch(/不要喂食/)
    expect(review.tasks[0]).toMatchObject({ id: 'week-pause', to: 'health' })
    expect(review.tasks.some((t) => ['workout', 'programs'].includes(t.to))).toBe(false)
    expect(review.swaps).toEqual([])
    expect(action.route).toBe('health')
    const output = exportText(review, brain, day, 'private')
    expect(output).toContain('暂停训练')
    expect(output).toContain('低血糖')
    expect(output).not.toMatch(
      /采样私密文字|多做 1 次|补 1 组|尝试进阶|当日替换建议|走一轮造型|NaN|undefined/,
    )
  })
  it('自填范围无法隐藏极高血糖，保留复测和紧急就医提示', () => {
    const { day, brain, action, rx, review } = scenario({
      health: { glucose: 20 },
      labRanges: { glucose: { high: 30 } },
    })
    expect(labFlags(day, '女')).toMatchObject([{ key: 'glucose', urgent: true }])
    expect(brain.pause).toBe(true)
    expect(brain.alerts[0]).toMatchObject({ tone: 'red', to: 'health' })
    expect(brain.alerts[0].simple).toMatch(/复测|再测/)
    expect(brain.alerts[0].simple).toMatch(/急救|急诊/)
    expect(brain.alerts[0].simple).toMatch(/持续.{0,10}16\.7/)
    expect(brain.alerts[0].simple).not.toContain('低血糖')
    expect(action.route).toBe('health')
    expect(rx.simple).toContain('停')
    expect(review.tasks[0]).toMatchObject({ id: 'week-pause', to: 'health' })
    expect(coachSummary(brain).instruction).toBe('pause')
  })

  it('无恢复记录的计划休息日，严重血压读数优先于休息与资料不足', () => {
    const { brain, action, review, rx } = scenario({
      recovery: undefined,
      health: { dbp: 120 },
      dayType: '休息',
    })
    expect(brain).toMatchObject({ dayType: '休息', confidence: '待记录', pause: true })
    expect(readiness(brain)).toBe(0)
    expect(review.points.at(-1)?.score).toBe(0)
    expect(action.route).toBe('health')
    expect(rx).toMatchObject({ tone: 'red', to: 'health', title: '暂停训练' })
    expect(brain.alerts.map((a) => a.key)).toEqual(['bp'])
    expect(coachSummary(brain).instruction).toBe('pause')
  })

  it('睡眠停练叠加容量超线时，保留容量数据，不让红色减组建议替代停练警报', () => {
    const previous = dayAt('2026-10-20', {
      sets: Array.from({ length: 20 }, (_, i) => ({ ...fixture.days[0].sets[0], id: 'work-' + i })),
    })
    const { brain, rx, review } = scenario({ recovery: { ...rested, sleep: 3.5 } }, [previous])
    expect(brain.pause).toBe(true)
    expect(brain.volume.find((v) => v.muscle === '背阔')).toMatchObject({ sets: 20, tone: 'red' })
    expect(brain.alerts.some((a) => a.key === 'excess')).toBe(false)
    expect(brain.alerts[0]).toMatchObject({ key: 'deload', tone: 'red', to: 'recovery' })
    expect(brain.alerts[0].simple).toContain('3.5 小时')
    expect(
      brain.alerts
        .filter((a) => a.tone === 'red')
        .map((a) => a.simple)
        .join(''),
    ).not.toContain('撤掉最后一个加练动作')
    expect(review.priority[0].simple).toContain('停')
    expect(rx.to).toBe('recovery')
  })

  it('巅峰周日历本来就没有工作组时，危险读数也要单独保留停练任务', () => {
    const { brain, review, action, rx } = scenario({ health: { glucose: 3.5 } }, [], '2026-11-22')
    expect(brain.session.items).toEqual([])
    expect(brain.pause).toBe(true)
    expect(review.tasks[0]).toMatchObject({ id: 'week-pause', to: 'health' })
    expect(review.tasks.some((t) => t.id === 'week-stage')).toBe(false)
    expect(action.route).toBe('health')
    expect(rx.to).toBe('health')
  })

  it.each([78.4, 81.6])('80 → %d kg 达到应用复核线，部分外观评分不能解除拦截', (kg) => {
    const result = assessLook({ fullness: 4 }, kg, 80)
    expect(result.title).toBe('先查安全')
    expect(result.science).not.toMatch(/undefined|NaN/)
  })

  it('巅峰周仅记相邻两次晨重也要拦截，清空三项外观评分后仍生效', () => {
    for (const peak of [undefined, {}, { fullness: 3 }, { fullness: 3, retention: 3, vascularity: 2 }]) {
      const { brain, action, review, rx } = scenario(
        { weight: 78.4, peak },
        [dayAt('2026-11-16', { weight: 80 })],
        stage,
      )
      expect(brain.pause, JSON.stringify(peak)).toBe(true)
      expect(brain.alerts[0]).toMatchObject({ key: 'stage-review', to: 'peak', tone: 'red' })
      expect(action.route).toBe('peak')
      expect(review.tasks[0]).toMatchObject({ id: 'week-pause', to: 'peak' })
      expect(rx.to).toBe('peak')
      expect(rx.simple).toContain('停')
    }
  })

  it('仅凭两次晨重触发的停练，次日回看周报时战备分不得丢失', () => {
    const first = dayAt('2026-11-16', { weight: 80 })
    const second = dayAt(stage, { weight: 78.4 })
    const today = scenario({ weight: 78.4, recovery: undefined }, [first], stage)
    const tomorrow = scenario({ weight: 78.4 }, [second, first], '2026-11-18')
    expect(today.brain.pause).toBe(true)
    expect(today.brain.readiness).toBe(1)
    expect(tomorrow.brain.pause).toBe(false)
    expect(tomorrow.review.points.find((p) => p.date === stage)?.score).toBe(1)
  })

  it.each([{ health: { sbp: 135 } }, { recovery: { ...rested, pain: { 肩: 2 } } }])(
    '赛前优先休息时不再要求排练 %j',
    (input) => {
      const peak = { fullness: 4, retention: 2, vascularity: 4 }
      const { brain, review, rx } = scenario(
        { ...input, weight: 80, peak },
        [dayAt('2026-11-16', { weight: 80 })],
        stage,
      )
      expect(brain).toMatchObject({ pause: false, dayType: '休息', readinessText: '优先休息', swaps: [] })
      expect(rx.simple).toContain('休息')
      expect(review.tasks[0].id).toBe('week-stage-rest')
      expect(assessLook(peak, 80, 80).simple).not.toContain('走一轮造型')
      expect(brain.alerts.map((a) => a.simple).join('')).not.toMatch(/走一轮造型|空载试做|加练一组/)
      expect(coachSummary(brain).instruction).toBe('rest')
    },
  )

  it.each([{ sleep: 3.5 }, { pain: { 肩: 7 } }])('普通化验复核不能抢占停练原因和周报去向 %j', (recovery) => {
    const { brain, action, review, report } = scenario({
      health: { sbp: 135 },
      recovery: { ...rested, ...recovery },
    })
    expect(brain.pause).toBe(true)
    expect(action.route).toBe('recovery')
    expect(review.priority[0].simple).toMatch(/停练|暂停训练/)
    expect(review.tasks[0]).toMatchObject({ id: 'week-pause', to: 'recovery' })
    expect(report.tasks[0]).toMatchObject({ id: 'week-pause', to: 'recovery' })
    expect(brain.alerts.some((alert) => alert.key === 'lab-review')).toBe(true)
  })
})

describe('复核窗口、同项更新与趋势回看', () => {
  const performed = dayAt('2026-10-20', {
    sets: Array.from({ length: 4 }, (_, index) => ({
      ...fixture.days[0].sets[0],
      id: 'prior-' + index,
      reps: 12,
      rir: 2,
    })),
  })
  const healthDay = (when: string, health: Health) => dayAt(when, { health })

  it('只查截至当天 7 个自然日，既往严重读数转为复核，不把未来复测或异项当解除条件', () => {
    const prior = [
      healthDay('2026-10-22', { sbp: 120, glucose: 5.2, rhr: 245 }),
      performed,
      healthDay('2026-10-14', { egfr: 42 }),
      dayAt('2026-10-18', { labRanges: { glucose: { high: 5.5 } } }),
      healthDay('2026-10-15', { sbp: 180, glucose: 3.4 }),
    ]
    const held = scenario({ health: { dbp: 72 } }, prior)
    expect(held.brain.pause).toBe(false)
    expect(held.brain.alerts[0]).toMatchObject({ key: 'lab-review', tone: 'gold', to: 'health' })
    const why = held.brain.alerts[0].science
    expect(why).toContain('2026-10-15 收缩压')
    expect(why).toContain('2026-10-15 空腹血糖')
    expect(why).not.toMatch(/eGFR|静息心率|2026-10-22|2026-10-14/)
    expect(held.brain.readinessText).not.toContain('进阶')
    expect(held.rx.title).toBe('本次不加量')
    expect(held.report.tasks[0].id).toBe('week-labs')
    const one = scenario({ health: { sbp: 120 } }, prior)
    expect(one.brain.alerts[0].science).toContain('空腹血糖')
    expect(one.brain.alerts[0].science).not.toContain('收缩压')
    const all = scenario({ health: { sbp: 120, glucose: 5.2 } }, prior)
    expect(all.brain.alerts.some((a) => a.key === 'lab-review')).toBe(false)
    expect(all.rx.title).toBe('尝试进阶')
    // 周报保留曾出现过的事件，当天不重复停练。
    expect(all.report.context.find((a) => a.key === 'labs')?.science).toContain('2026-10-15')
    expect(all.review.points.find((p) => p.date === '2026-10-15')?.score).toBe(0)
    expect(all.review.points.find((p) => p.date === date)?.score).toBe(100)
  })

  it('同一项目取最新异常，按当次区间解释，后续零值也是有效更新', () => {
    const prior = [
      dayAt('2026-10-19', { health: { alt: 60 }, labRanges: { alt: { high: 55 } } }),
      dayAt('2026-10-16', { health: { alt: 80 }, labRanges: { alt: { high: 55 } } }),
      performed,
    ]
    const held = scenario({}, prior)
    expect(held.brain.alerts[0].science).toContain('2026-10-19')
    expect(held.brain.alerts[0].science).not.toContain('2026-10-16')
    expect(held.report.context.find((a) => a.key === 'labs')?.simple).toContain('1 项')
    const updated = scenario({ health: { alt: 0 }, labRanges: { alt: { low: 0, high: 55 } } }, prior)
    expect(updated.rx.title).toBe('尝试进阶')
    expect(updated.brain.alerts.some((a) => a.key === 'lab-review')).toBe(false)
  })

  it('第 8 天的旧读数与明日记录均不进入本周安全判断', () => {
    const { brain, report, rx } = scenario({}, [
      healthDay('2026-10-14', { sbp: 185 }),
      performed,
      healthDay('2026-10-22', { glucose: 3 }),
    ])
    expect(brain.alerts.map((a) => a.key)).toEqual(['steady'])
    expect(report.tasks.some((t) => t.id === 'week-labs')).toBe(false)
    expect(rx.title).toBe('尝试进阶')
  })

  it('30 / 90 天均含当天，备注和单填区间保留在报告，不增添曲线测点', () => {
    const rows = [
      healthDay('2026-10-22', { alt: 20000 }),
      healthDay('2026-07-24', { alt: 2 }),
      dayAt('2026-08-01', { labRanges: { alt: { low: 0 } } }),
      dayAt('2026-08-02'),
      healthDay('2026-07-23', { alt: 1 }),
      healthDay('2026-09-21', { alt: 3 }),
      healthDay('2026-09-22', { alt: 4 }),
      healthDay('2026-09-23', { alt: 5 }),
      healthDay('2026-10-12', { notes: '只有备注' }),
      healthDay(date, { alt: 0 }),
    ]
    const days = recordDays(rows, date)
    expect(days).toHaveLength(8)
    expect(windowStart(date, '90')).toBe('2026-07-24')
    expect(windowStart(date, '30')).toBe('2026-09-22')
    expect(windowStart(date, 'all')).toBeUndefined()
    expect(samples(days, 'alt').map((s) => s.value)).toEqual([1, 2, 3, 4, 5, 0])
    expect(samples(days, 'alt', windowStart(date, '90')).map((s) => s.value)).toEqual([2, 3, 4, 5, 0])
    const last = samples(days, 'alt', windowStart(date, '30'))
    expect(last.map((s) => s.value)).toEqual([4, 5, 0])
    const plot = plotSeries(last, '2026-09-22', date)
    expect(plot.points.map((p) => p.day)).toEqual([0, 1, 29])
    expect(plot.points.map((p) => p.left)).toEqual([0, 100 / 29, 100])
    expect(plot.dashed.match(/M/g)).toHaveLength(1)
    expect(plot.solid.match(/M/g)).toHaveLength(1)
    expect(change(5.6, 5.5)).toBe('+0.1')
    expect(change(5.5, 5.6)).toBe('−0.1')
    expect(change(0, 0)).toBe('持平')
  })

  it('单点零值与最宽录入跨度的图轴、点位都有限', () => {
    const points = samples([healthDay('2026-10-20', { tsh: 500 }), healthDay(date, { tsh: 0 })], 'tsh')
    const single = plotSeries(points.slice(1), date, date)
    expect(single.points).toMatchObject([{ day: 0, left: 50 }])
    for (const graph of [single, plotSeries(points, '2026-10-20', date)]) {
      expect(graph.ticks.every(Number.isFinite)).toBe(true)
      for (const { top } of graph.points) {
        expect(top).toBeGreaterThanOrEqual(0)
        expect(top).toBeLessThanOrEqual(100)
      }
    }
  })
})

describe('恢复分、关节和停练边界', () => {
  it('活动信息不替代主观恢复，缺测不显示默认分，零分关节算已测', () => {
    const missing = scenario({ recovery: { steps: 8000, minutes: 0, pain: {} } })
    expect(missing.brain).toMatchObject({ confidence: '待记录', readiness: 65, pause: false })
    expect(readiness(missing.brain)).toBeUndefined()
    expect(missing.review.points.at(-1)?.score).toBeUndefined()
    expect(missing.action.route).toBe('recovery')
    for (const recovery of [{ ...rested, sleep: undefined }, { ...rested, pain: {} }, { sleep: 8 }]) {
      const { brain } = scenario({ recovery })
      expect(brain).toMatchObject({ confidence: '有限', readiness: 80 })
      expect(brain.readinessText).not.toContain('进阶')
    }
    const complete = scenario()
    expect(complete.brain).toMatchObject({ confidence: '充足', readiness: 100, reasons: [], soreJoints: [] })
    expect(complete.review.maxPain).toBe(0)
    expect(complete.review.jointScores.every((j) => j.count === 1 && j.current === 0)).toBe(true)
    expect(missing.review.maxPain).toBeUndefined()
    expect(heat(undefined)).toBe('missing')
    expect(heat(0)).toBe('clear')
  })

  it('清除一处关节不适不抹掉其他部位，全部清空后撤回置信度', () => {
    const start = { ...rested, pain: { 肩: 8, 膝: 2 } }
    const next = mergeRecovery(start, { pain: { 肩: undefined }, minutes: 0 })
    expect(next.pain).toEqual({ 膝: 2 })
    expect(next.minutes).toBe(0)
    expect(start.pain).toEqual({ 肩: 8, 膝: 2 })
    expect(scenario({ recovery: next }).brain).toMatchObject({ soreJoints: ['膝'], pause: false })
    const last = mergeRecovery(next, { pain: { 膝: undefined } })
    expect(last.pain).toBeUndefined()
    expect(scenario({ recovery: last }).brain.confidence).toBe('有限')
  })

  it.each([
    [{ sleep: 3.99 }, 25, true, true],
    [{ sleep: 4 }, 68, false, false],
    [{ sleep: 4, stress: 4 }, 60, false, false],
    [{ sleep: 4.25, fatigue: 4 }, 59, true, false],
    [{ quality: 2, fatigue: 5 }, 25, true, true],
    [{ quality: 3, fatigue: 5 }, 78, false, false],
    [{ quality: 2, fatigue: 4 }, 80, false, false],
    [{ sleep: 0, quality: 1, fatigue: 5, soreness: 5, stress: 5, pain: { 踝: 10 } }, 0, true, true],
    [{ sleep: 24, quality: 5, fatigue: 1, stress: 1, soreness: 1 }, 100, false, false],
  ] as const)('固定完整恢复样本 %j，手算封顶后 %d 分', (patch, score, deload, pause) => {
    const { brain, action, rx, review } = scenario({ recovery: { ...rested, ...patch } })
    expect(brain).toMatchObject({ readiness: score, deload, pause, confidence: '充足' })
    expect(readiness(brain)).toBe(score)
    if (pause) {
      expect(action.route).toBe('recovery')
      expect(rx).toMatchObject({ tone: 'red', to: 'recovery' })
      expect(rx.simple).toContain('停')
      expect(review.tasks[0].id).toBe('week-pause')
    }
  })

  it('六处关节从 0 至 10 分逐级核对评分、避痛、减量与停练', () => {
    const scores = [100, 95, 90, 85, 59, 59, 59, 25, 25, 25, 25]
    const band = [
      'clear',
      'watch',
      'watch',
      'watch',
      'reduce',
      'reduce',
      'reduce',
      'stop',
      'stop',
      'stop',
      'stop',
    ]
    for (const joint of ['肩', '肘', '腕', '下背', '膝', '踝'] as const) {
      for (const [n, value] of scores.entries()) {
        const { brain, action, rx, review } = scenario({ recovery: { ...rested, pain: { [joint]: n } } })
        const reason = joint + n
        expect(heat(n), reason).toBe(band[n])
        expect(brain.readiness, reason).toBe(value)
        expect(brain.soreJoints, reason).toEqual(n === 0 ? [] : [joint])
        expect(brain.deload, reason).toBe(n >= 4)
        expect(brain.pause, reason).toBe(n >= 7)
        expect(review.maxPain, reason).toBe(n)
        if (n > 0) {
          expect(action.route, reason).toBe('recovery')
          expect(brain.readinessText, reason).not.toContain('进阶')
          expect(rx.simple, reason).not.toMatch(/多做 1 次|热身顺利时试/)
        }
        if (n >= 7) {
          expect(brain.swaps, reason).toEqual([])
          expect(rx.simple, reason).toContain('停')
          expect(review.tasks[0].id, reason).toBe('week-pause')
          expect(coachSummary(brain).instruction, reason).toBe('pause')
        }
      }
    }
  })

  it('多处疼痛仅按最高分扣分，遇重度不适阻止所有计量类型进阶', () => {
    const mild = scenario({ recovery: { ...rested, pain: { 膝: 2, 肘: 3, 踝: 1 } } })
    expect(mild.brain.readiness).toBe(85)
    expect(mild.brain.reasons).toEqual(['关节不适 −15'])
    expect(coachSummary(mild.brain).instruction).toBe('avoid-pain')
    const { brain, profile } = scenario({ recovery: { ...rested, pain: { 肩: 1, 膝: 7, 踝: 2 } } })
    expect(brain.swaps).toEqual([])
    for (const exerciseId of ['lat-01', 'lat-06', 'core-07', 'grip-06']) {
      const advice = prescription({ ...item, exerciseId }, profile, date, lib, brain)
      expect(advice).toMatchObject({ to: 'recovery', tone: 'red' })
      expect(advice.simple).toContain('停')
      expect(advice.simple).not.toMatch(/试做|加重|每组|减到|多做/)
    }
  })

  it('近七天三次高疲劳触发减量，前周和明天不计入', () => {
    const tired = (d: string) => dayAt(d, { recovery: { fatigue: 4 } })
    const days = [tired('2026-10-22'), tired('2026-10-14'), tired('2026-10-17'), tired('2026-10-20')]
    expect(scenario({}, days).brain.deload).toBe(false)
    const { brain, review, action } = scenario({}, [...days, tired('2026-10-15')])
    expect(brain).toMatchObject({ pause: false, deload: true, readiness: 59 })
    expect(brain.alerts[0].science).toContain('高疲劳 3 天')
    expect(coachSummary(brain).instruction).toBe('reduce')
    expect(action.play).toBeUndefined()
    expect(review.tasks[0].id).toBe('week-ease')
  })

  it('周均睡眠保留零值，跳过缺测，前后两周不重叠，历史不补虚构分数', () => {
    const night = (d: string, sleep: number) => dayAt(d, { recovery: { sleep } })
    const { profile, brain, review } = scenario({}, [
      night('2026-10-07', 24),
      night('2026-10-08', 6),
      night('2026-10-14', 8),
      night('2026-10-15', 0),
      night('2026-10-17', 6),
      night('2026-10-22', 2),
    ])
    expect(brain.sleep).toBeCloseTo(14 / 3, 10)
    expect(review.previousSleep).toBe(7)
    expect(review.points).toHaveLength(14)
    expect(review.points.filter((p) => p.sleep !== undefined).map((p) => p.sleep)).toEqual([6, 8, 0, 6, 8])
    expect(review.points.find((p) => p.date === '2026-10-16')?.score).toBeUndefined()
    expect(historyDays(profile, date, 7, 'private').map((d) => d.recovery?.sleep)).toEqual([
      0,
      undefined,
      6,
      undefined,
      undefined,
      undefined,
      8,
    ])
  })

  it('平台与低工作量可以同时出现，健康警报出现后两类加码建议都要撤回', () => {
    const exercise = fixture.days[0].sets[0]
    const prior = Array.from({ length: 13 }, (_, i) =>
      dayAt('2026-10-' + String(i + 8).padStart(2, '0'), {
        weight: 82,
        sets: i >= 10 ? [{ ...exercise }] : [],
      }),
    )
    const plain = scenario({ weight: 82 }, prior)
    expect(plain.brain.alerts.map((a) => a.key)).toEqual(expect.arrayContaining(['plateau', 'low']))
    for (const health of [{ glucose: 13.9 }, { sbp: 180 }, { dbp: 85 }]) {
      const { brain, review } = scenario({ weight: 82, health }, prior)
      expect(brain.plateau).toBe(true)
      expect(brain.alerts.some((a) => ['plateau', 'low'].includes(a.key))).toBe(false)
      expect(review.tasks.some((t) => ['week-plateau', 'week-low'].includes(t.id))).toBe(false)
    }
  })
})

describe('巅峰周只按相邻晨重与有效主观评分判断外观', () => {
  const clear = { fullness: 4, vascularity: 4, retention: 2 }
  const flat = { fullness: 2, vascularity: 3, retention: 2 }
  const soft = { fullness: 3, vascularity: 3, retention: 4 }
  it.each([
    [flat, 79.8, '偏干瘪'],
    [flat, 79.81, '信号不一致'],
    [soft, 80.2, '线条偏软'],
    [soft, 80.19, '信号不一致'],
    [clear, 79.2, '饱满清晰'],
    [clear, 80.8, '饱满清晰'],
    [clear, 79.19, '信号不一致'],
    [clear, 80.81, '信号不一致'],
    [flat, 78.41, '偏干瘪'],
    [soft, 81.59, '线条偏软'],
    [flat, 78.4, '先查安全'],
    [soft, 81.6, '先查安全'],
  ] as const)('%j，80 → %d kg 归为 %s', (peak, kg, expected) => {
    expect(assessLook(peak, kg, 80).title).toBe(expected)
  })

  it('枚举全部 125 组三项评分，交叉检查各变化量的分类总数与强制暂停', () => {
    // 绿档有 2×2×2 种，干瘪 2×3×2 种，偏软 3×3×2 种，其余均为信号不一致。
    const totals = [
      [78.4, { 先查安全: 125 }],
      [79.8, { 偏干瘪: 12, 饱满清晰: 8, 信号不一致: 105 }],
      [80, { 饱满清晰: 8, 信号不一致: 117 }],
      [80.2, { 线条偏软: 18, 饱满清晰: 8, 信号不一致: 99 }],
      [81.6, { 先查安全: 125 }],
    ] as const
    const grades = [1, 2, 3, 4, 5]
    const all = grades.flatMap((fullness) =>
      grades.flatMap((vascularity) => grades.map((retention) => ({ fullness, vascularity, retention }))),
    )
    for (const [weight, expected] of totals) {
      const counts: Record<string, number> = {}
      for (const peak of all) {
        const title = assessLook(peak, weight, 80).title
        counts[title] = (counts[title] ?? 0) + 1
      }
      expect(counts, String(weight)).toEqual(expected)
    }
    expect(all.every((peak) => assessLook(peak, 80, 80, true).title === '先查安全')).toBe(true)
    expect(assessLook({}, undefined, undefined, true)).toMatchObject({ title: '先查安全', tone: 'red' })
  })

  it('缺重和缺项不作分类，跳过昨天时不拿前天、未来或档案体重补值', () => {
    for (const value of [undefined, 0, -1, NaN, Infinity]) {
      expect(assessLook(clear, 80, value).title).toBe('先补记录')
      expect(assessLook(clear, value, 80).title).toBe('先补记录')
    }
    for (const key of ['fullness', 'vascularity', 'retention'] as const) {
      expect(assessLook({ ...clear, [key]: undefined }, 80, 80).title).toBe('先补记录')
      for (const invalid of [0, 1.5, 6]) {
        expect(DaySchema.safeParse(dayAt(stage, { peak: { ...clear, [key]: invalid } })).success).toBe(false)
      }
    }
    const { brain } = scenario(
      { weight: 78, peak: clear },
      [dayAt('2026-11-18', { weight: 90 }), dayAt('2026-11-15', { weight: 81 })],
      stage,
    )
    expect(brain.pause).toBe(false)
    expect(brain.alerts.some((a) => ['stage-review', 'stage-look'].includes(a.key))).toBe(false)
  })

  it('普通阶段未进入晨间外观流程时，不把两次称量自动解释为赛前复核', () => {
    const { brain } = scenario({ weight: 78.4 }, [dayAt('2026-10-20', { weight: 80 })])
    expect(brain.phase).toBe('备赛')
    expect(brain.alerts.some((a) => a.key.startsWith('stage'))).toBe(false)
  })
})

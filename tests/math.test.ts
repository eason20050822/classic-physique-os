import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { demo, lib } from '@/data'
import { Proportions } from '@/features/physique/Proportions'
import { Competition } from '@/features/physique/Season'
import {
  comparison,
  deltaUnit,
  gapMessage,
  heightBand,
  historyUntil,
  units,
} from '@/features/physique/readings'
import { assess } from '@/lib/brain'
import { kgSlope, ratioTargets, weightCap, weightSeries } from '@/lib/physique'
import { physiquePriorities } from '@/lib/priorities'
import { addDays, dayLabel, diffDays, lastWeight, today, windowDays } from '@/lib/time'
import { DaySchema, isoDate, MeasurementSchema, personSchema } from '@/types'
import type { Day, Measurements, Person } from '@/types'
import { profile } from './support/fixture'

// Only substitute the app store. Render the actual user-facing calculation and eligibility branches.
const form = structuredClone(profile)
vi.mock('@/state', () => ({ useApp: () => ({ profile: form, pro: false }) }))

function record(date: string, weight?: number, measurements?: Measurements): Day {
  return { date, weight, measurements, sets: [], meals: [] }
}
function withDays(days: Day[]) {
  const p = structuredClone(profile)
  p.days = days
  return p
}
function october(weights: (number | undefined)[]) {
  return weights.map((w, i) => record('2026-10-' + (11 + i), w))
}
function trend(weights: (number | undefined)[]) {
  const days = october(weights)
  return assess(withDays(days), days.at(-1)!.date, lib)
}
function constant(n: number, value: number): number[] {
  return Array(n).fill(value)
}

// Transcribed from both official Men's Classic Physique tables, CM and KG columns.
// https://www.ifbbpro.com/rules/ and https://www.ifbbpro.com/npc-worldwide/rules/
// For the last row, over 200.7 cm has no upper bound.
const official = [
  [162.6, 80.3, 75.7],
  [165.1, 82.6, 78],
  [167.6, 84.8, 80.3],
  [170.2, 87.1, 82.6],
  [172.7, 89.4, 84.8],
  [175.3, 92.5, 88],
  [177.8, 96.2, 91.6],
  [180.3, 99.3, 94.8],
  [182.9, 103, 98.4],
  [185.4, 106.1, 101.6],
  [188, 109.8, 105.2],
  [190.5, 112.9, 108.4],
  [193, 116.1, 111.6],
  [195.6, 119.3, 114.8],
  [198.1, 122.5, 117.9],
  [200.7, 125.6, 121.1],
  [Infinity, 128.8, 124.3],
]

function competition(sex: Person['sex'], league: Person['league'], kg?: number) {
  form.person = { ...profile.person, sex, league, height: 180.3 }
  const last = kg === undefined ? undefined : { date: '2026-10-24', value: kg }
  return renderToStaticMarkup(createElement(Competition, { last }))
}

describe('男子古典限重', () => {
  it('两套官方表的 16 个净高界点含本档，左右 0.01 cm 分别取对应档', () => {
    function check(cm: number, row: number) {
      const [top, pro, npc] = official[row]
      const lower = row ? '> ' + official[row - 1][0].toFixed(1) : ''
      const upper = top === Infinity ? '' : '≤ ' + top.toFixed(1)
      expect([weightCap(cm, 'pro'), weightCap(cm, 'npc')], cm + ' cm').toEqual([pro, npc])
      expect(heightBand(cm)).toBe([lower, upper].filter(Boolean).join(' 至 '))
    }
    check(120, 0)
    official.slice(0, -1).forEach(([cm], i) => {
      check(cm - 0.01, i)
      check(cm, i)
      check(cm + 0.01, i + 1)
    })
    check(235, 16)
    for (const cm of [0, -1, NaN, Infinity, -Infinity]) expect(weightCap(cm)).toBeUndefined()
    for (const cm of [119.99, 235.01]) expect(personSchema.shape.height.safeParse(cm).success).toBe(false)
  })

  it('相同晨重在两个赛制的差额方向相反，女子档案不展示个人限重结论', () => {
    expect(competition('男', 'pro', 97)).toContain('低于上限 2.3 kg')
    expect(competition('男', 'npc', 97)).toContain('高于上限 2.2 kg')
    expect(competition('男', 'pro')).toContain('记下晨重')
    for (const league of ['pro', 'npc'] as const) {
      const html = competition('女', league, 97)
      expect(html).toContain('不适用于女子项目')
      expect(html).not.toMatch(/高于上限|低于上限|与上限相同|晨重 97/)
      expect(html).toContain('href="https://www.ifbbpro.com/rules/"')
      expect(html).toContain('href="https://www.ifbbpro.com/npc-worldwide/rules/"')
    }
    expect(personSchema.safeParse({ ...profile.person, age: 17 }).success).toBe(false)
  })

  it('恰差 10 克与不足 10 克分开表达，压线视作相同', () => {
    expect(gapMessage(99.29, 99.3)).toBe('低于上限 0.01 kg')
    expect(gapMessage(99.3, 99.3)).toBe('与上限相同')
    expect(gapMessage(99.301, 99.3)).toBe('高于上限 不足 0.01 kg')
    expect(gapMessage(94.81, 94.8)).toBe('高于上限 0.01 kg')
  })
})

describe('围度与比例', () => {
  it('肩宽独立于腰围，重设腰围只联动未自定义的围度，临界半毫米向上取整', () => {
    expect(ratioTargets(170)).toEqual({
      shoulderWidth: 40,
      shoulders: 123.8,
      chest: 108.6,
      waist: 76.5,
      arm: 39.8,
      thigh: 59.7,
      calf: 38.3,
    })
    expect(ratioTargets(180, { waist: 80, arm: 39.25, chest: undefined })).toEqual({
      shoulderWidth: 42.3,
      shoulders: 129.4,
      chest: 113.6,
      waist: 80,
      arm: 39.25,
      thigh: 62.4,
      calf: 40,
    })
    expect(units('weight')).toBe('kg')
    expect(units('bodyFat')).toBe('%')
    expect(deltaUnit('bodyFat')).toBe('个百分点')
    for (const key of ['shoulderWidth', 'shoulders', 'chest', 'waist', 'arm', 'thigh', 'calf'] as const)
      expect([units(key), deltaUnit(key)]).toEqual(['cm', 'cm'])
  })

  it('混合日期分别取每项最近两次测量，比例显示用肩围及大腿围，缺腰围时留空', () => {
    const days = [
      record('2026-10-22', 100, { shoulders: 155, waist: 99 }),
      record('2026-10-19', 82, { shoulders: 120, waist: 82 }),
      record('2026-10-21', undefined, { shoulderWidth: 40, shoulders: 128, thigh: 60 }),
      record('2026-10-20', 81, { waist: 80 }),
    ]
    const h = historyUntil(days, '2026-10-21')
    const targets = ratioTargets(180, { shoulders: 130, waist: 80, thigh: 64 })
    const rows = comparison(h, targets)
    expect(rows.find((r) => r.key === 'shoulders')).toMatchObject({
      latest: { date: '2026-10-21', value: 128 },
      prior: { date: '2026-10-19', value: 120 },
      delta: 8,
      difference: -2,
    })
    expect(rows.find((r) => r.key === 'waist')).toMatchObject({
      latest: { date: '2026-10-20', value: 80 },
      delta: -2,
      difference: 0,
      ratio: 1,
    })
    expect(rows.find((r) => r.key === 'arm')).toMatchObject({
      latest: undefined,
      ratio: undefined,
      difference: undefined,
    })
    expect(h.observations('shoulders', '2026-10-20').latest?.value).toBe(120)
    const render = (data: typeof rows) =>
      renderToStaticMarkup(
        createElement(Proportions, {
          rows: data,
          selected: 'shoulders',
          select: vi.fn(),
          edit: vi.fn(),
        }),
      ).replace(/<[^>]+>/g, '')
    const text = render(rows)
    expect(text).toContain('肩腰比1.60')
    expect(text).toContain('大腿腰比0.75')
    expect(text).toContain('不同日期')
    const partial = render(comparison(historyUntil([days[2]], '2026-10-21'), targets))
    expect(partial).toContain('肩腰比—')
    expect(partial).toContain('大腿腰比—')
  })

  it('零或非有限分母不能成为雷达图坐标，档案拒绝无效腰围与晨重', () => {
    const history = historyUntil([record('2026-10-21', 80, { waist: 80 })], '2026-10-21')
    for (const invalid of [0, NaN, Infinity]) {
      expect(MeasurementSchema.safeParse({ waist: invalid }).success).toBe(false)
      expect(DaySchema.safeParse(record('2026-10-21', invalid)).success).toBe(false)
      const rows = comparison(history, { ...ratioTargets(180), waist: invalid })
      expect(rows.find((r) => r.key === 'waist')!.ratio).toBeUndefined()
    }
  })

  it('弱项按未舍入的相对差距排序，肩宽腰围不参与，未来复测不能补足一周', () => {
    const p = withDays([
      record('2026-10-31', 83, { chest: 111, arm: 44 }),
      record('2026-10-24', 82, { shoulderWidth: 37, waist: 72, chest: 99.56, arm: 39.84, thigh: 59.99 }),
      record('2026-10-17', 81, { chest: 98 }),
    ])
    p.person.targets = { arm: 40, chest: 100, thigh: 60 }
    const b = assess(p, '2026-10-24', lib)
    const { rows } = physiquePriorities(p, '2026-10-24', b, lib)
    expect(rows.map((r) => r.key)).toEqual(['chest', 'arm', 'thigh'])
    expect(rows.map((r) => r.hasData)).toEqual([true, false, false])
    expect(rows[0].ratio).toBeCloseTo(0.0044, 10)
    expect(rows[1].ratio).toBeCloseTo(0.004, 10)
    expect(rows[2].ratio).toBeCloseTo(1 / 6000, 10)
    expect(rows[2].advice.title).toContain('0.01 cm')
  })
})

describe('自然日与回放', () => {
  it('本地零点与深夜记入当地自然日，含闰日和夏令时切换日', () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date(2024, 1, 29, 0, 1))
      expect(today()).toBe('2024-02-29')
      vi.setSystemTime(new Date(2024, 2, 10, 23, 59))
      expect(today()).toBe('2024-03-10')
      expect(addDays(today(), 1)).toBe('2024-03-11')
      vi.setSystemTime(new Date(2024, 10, 3, 23, 59))
      expect(today()).toBe('2024-11-03')
      expect(addDays(today(), -1)).toBe('2024-11-02')
    } finally {
      vi.useRealTimers()
    }
  })

  it('世纪闰年、平年、跨年反向回溯和星期均按公历计算', () => {
    expect(isoDate.safeParse('2000-02-29').success).toBe(true)
    expect(dayLabel('2000-02-29').replace(/\s+/g, ' ')).toBe('2月29日 周二')
    expect(addDays('2000-03-01', -1)).toBe('2000-02-29')
    expect(diffDays('2000-03-01', '2000-02-28')).toBe(2)
    for (const y of [1900, 2100, 2200]) {
      expect(isoDate.safeParse(y + '-02-29').success).toBe(false)
      expect(addDays(y + '-02-28', 1)).toBe(y + '-03-01')
    }
    expect(addDays('2025-01-01', -1)).toBe('2024-12-31')
    expect(diffDays('2024-01-01', '2025-01-01')).toBe(-366)
  })

  it('闰日滚动均重包含当日及前 6 天，左侧窗口能读取图外历史，缺测不补零', () => {
    const days = [
      record('2024-02-22', 70),
      record('2024-02-23', 77),
      record('2024-02-26', 79),
      record('2024-02-27'),
      record('2024-02-29', 81),
      record('2024-03-02', 300),
    ]
    expect(weightSeries(days, '2024-03-01', 3)).toEqual([
      { date: '2024-02-28', weight: undefined, avg: 226 / 3, count: 3 },
      { date: '2024-02-29', weight: 81, avg: 79, count: 3 },
      { date: '2024-03-01', weight: undefined, avg: 80, count: 2 },
    ])
    expect(weightSeries(days, '2024-02-21', 1)).toEqual([
      { date: '2024-02-21', weight: undefined, avg: undefined, count: 0 },
    ])
  })

  it('空白档案只用建档体重兜底，不把基线或未来记录算作当日观测', () => {
    const readWeight = vi.fn(() => 105)
    const readTape = vi.fn(() => ({ waist: 90, shoulders: 143 }))
    const p = withDays([
      {
        ...record('2026-10-25'),
        get weight() {
          return readWeight()
        },
        get measurements() {
          return readTape()
        },
      },
    ])
    const before = assess(p, '2026-10-24', lib)
    expect(lastWeight(p, '2026-10-24')).toBe(82)
    expect(before).toMatchObject({
      weight: 82,
      measured: {},
      avg: undefined,
      previousAvg: undefined,
      rate: undefined,
      slope: undefined,
      waistDelta: undefined,
      plateau: false,
    })
    expect(
      before.series.every(
        (point) => point.count === 0 && point.weight === undefined && point.avg === undefined,
      ),
    ).toBe(true)
    expect(before.alerts.some((a) => a.key === 'fast')).toBe(false)
    expect(historyUntil(p.days, '2026-10-24').observations('waist').latest).toBeUndefined()
    expect(readWeight).not.toHaveBeenCalled()
    expect(readTape).not.toHaveBeenCalled()
  })

  it('跨年乱序缺测按实际日期拟合，四次对四次可比，任一周仅三次不得计算周变化', () => {
    const end = '2025-01-02'
    const days = [
      record('2025-01-03', 250),
      record('2024-12-19', 150),
      record('2024-12-27', 80),
      record('2024-12-31', 81),
      record('2024-12-23', 80),
      record('2024-12-20', 80),
      record('2024-12-26', 80),
      record('2024-12-25', 80),
      record('2025-01-01'),
      record('2025-01-02', 78),
      record('2024-12-28', 82),
    ]
    const p = withDays(days)
    p.person.start = '2024-12-20'
    p.person.show = '2025-02-01'
    expect(windowDays(p, end, 7).map((d) => d.date)).toEqual([
      '2024-12-27',
      '2024-12-28',
      '2024-12-31',
      '2025-01-01',
      '2025-01-02',
    ])
    const b = assess(p, end, lib)
    expect(b).toMatchObject({ week: 2, daysLeft: 30, weight: 78, avg: 80.25, previousAvg: 80 })
    expect(b.rate).toBeCloseTo(0.3125, 10)
    // x = [0,1,4,6], y = [80,82,81,78]. Integer normal equations give 91 × slope = -35.
    expect(b.slope).toBeCloseTo(-5 / 13, 10)
    for (const missing of ['2024-12-20', '2024-12-27']) {
      const sparse = { ...p, days: days.filter((d) => d.date !== missing) }
      expect(assess(sparse, end, lib).rate).toBeUndefined()
    }
  })

  it('斜率至少需要三个已测点，日期方差为零无解，水平直线应给出零', () => {
    expect(kgSlope(october([82, undefined, 81]))).toBeUndefined()
    expect(kgSlope([80, 81, 82].map((w) => record('2026-10-21', w)))).toBeUndefined()
    expect(kgSlope(october([82, undefined, 82, 82]))).toBe(0)
    expect(kgSlope(october([82, undefined, 81, undefined, undefined, 79.5]).reverse())).toBe(-0.5)
  })

  it('内置赛季 10 月 21 日的独立手算结果，保留或删除未来 32 天必须一致', () => {
    const date = '2026-10-21'
    const recorded = structuredClone(demo)
    const replay = assess(recorded, date, lib)
    expect(replay.series).toHaveLength(112)
    expect(replay.series.at(-1)?.date).toBe(date)
    expect(replay.days14.map((d) => d.weight)).toEqual([
      89.4, 89.3, 89.4, 89.3, 88.9, 88.8, 89, 88.8, 88.9, 88.5, 88.7, 88.6, 88.4, 88.5,
    ])
    expect(replay.previousAvg).toBeCloseTo(624.1 / 7, 10)
    expect(replay.avg).toBeCloseTo(620.4 / 7, 10)
    expect(replay.rate).toBeCloseTo(-0.59285370934, 9)
    expect(replay.slope).toBeCloseTo(-1.8 / 28, 10)
    expect(replay.waistDelta).toBeCloseTo(-1.2, 10)
    expect(replay).toMatchObject({
      week: 12,
      daysLeft: 32,
      weight: 88.5,
      measured: { waist: 81.3, shoulders: 131.2 },
    })
    expect(recorded.days.filter((day) => day.date > date)).toHaveLength(32)
    recorded.days = recorded.days.filter((day) => day.date <= date)
    const past = assess(recorded, date, lib)
    for (const key of [
      'weight',
      'series',
      'avg',
      'previousAvg',
      'rate',
      'slope',
      'waistDelta',
      'measured',
      'plateau',
    ] as const)
      expect(replay[key], key).toEqual(past[key])
  })
})

describe('速度与平台的严格边界', () => {
  const rapid = (weights: (number | undefined)[]) => trend(weights).alerts.some((a) => a.key === 'fast')

  it('两周均重下降恰好 1% 不触发，下降 1.001% 才越线，不能先按展示位数舍入', () => {
    const prior = constant(7, 100)
    expect(rapid([...prior, ...constant(7, 99.001)])).toBe(false)
    expect(rapid([...prior, ...constant(7, 99)])).toBe(false)
    expect(rapid([...prior, ...constant(7, 98.999)])).toBe(true)
  })

  it('没有可比前周时复核 5 次且跨度至少 5 天，晨重每天降 0.14 kg 至 98 kg 恰为每周 1%', () => {
    expect(rapid([98.84, 98.7, 98.56, 98.42, 98.28, 98.14, 98])).toBe(false)
    expect(rapid([98.85, 98.7, 98.56, 98.42, 98.28, 98.14, 98])).toBe(true)
    expect(rapid([81, 80.8, 80.6, 80.4, 80.2])).toBe(false)
    expect(rapid([81, undefined, 80.6, 80.4, 80.2, 80])).toBe(true)
    expect(rapid([81, undefined, 80.6, undefined, 80.2, 80])).toBe(false)
    // Once a prior week is comparable the mean increased, even though this week's line descends.
    expect(rapid([...constant(7, 80), 81, undefined, 80.6, 80.4, 80.2, 80, undefined])).toBe(false)
  })

  it('平台同时要求周均变化低于 0.3% 和完整 10 日晨重', () => {
    // First week total 700 kg, last ten readings identical, so both fitted slopes are zero.
    const limit = [99.5, 99.5, 99.5, 100.6, ...constant(10, 100.3)]
    expect(trend(limit).plateau).toBe(false)
    const below = [99.5, 99.5, 99.5, 100.63, ...constant(10, 100.29)]
    expect(trend(below).plateau).toBe(true)
    const missing: (number | undefined)[] = constant(14, 84)
    missing[4] = undefined
    expect(trend(missing).plateau).toBe(false)
    expect(trend([undefined, ...constant(13, 84)]).plateau).toBe(true)
  })

  it('平台排除 7 日斜率折周恰为 ±0.5% 的读数，略小才进入', () => {
    const prev = constant(7, 84)
    // ±0.06 kg/day for 7 days = ±0.42 kg/week on the final 84 kg.
    expect(trend([...prev, 83.64, 83.7, 83.76, 83.82, 83.88, 83.94, 84]).plateau).toBe(false)
    expect(trend([...prev, 84.36, 84.3, 84.24, 84.18, 84.12, 84.06, 84]).plateau).toBe(false)
    expect(trend([...prev, 83.65, 83.7, 83.76, 83.82, 83.88, 83.94, 84]).plateau).toBe(true)
  })

  it('平台排除 10 日斜率折周恰为 ±0.15% 的读数，保持后 9 天相同以隔离 7 日斜率', () => {
    // Only day one differs by 330 g. Its centered day index is -4.5, Sxx = 82.5.
    // 330 × 4.5 / 82.5 = 18 g/day = 126 g/week, exactly 0.15% of 84 kg.
    const plateau = (first: number) => trend([...constant(4, 84), first, ...constant(9, 84)]).plateau
    expect(plateau(83.67)).toBe(false)
    expect(plateau(84.33)).toBe(false)
    expect(plateau(83.68)).toBe(true)
    expect(plateau(84.32)).toBe(true)
  })

  it('腰围首末相隔至少 5 天，减少 0.50 cm 排除平台，跨出 14 日的旧腰围不参与', () => {
    const days = october(constant(14, 82))
    days.unshift(record('2026-10-10', 85, { waist: 95 }))
    days.at(-1)!.measurements = { waist: 79.5 }
    days.at(-5)!.measurements = { waist: 80 }
    const replay = () => assess(withDays(days), '2026-10-24', lib)
    expect(replay().waistDelta).toBeUndefined()
    days.at(-6)!.measurements = { waist: 80 }
    expect(replay()).toMatchObject({ waistDelta: -0.5, plateau: false })
    days.at(-1)!.measurements = { waist: 79.51 }
    expect(replay().waistDelta).toBeCloseTo(-0.49, 10)
    expect(replay().plateau).toBe(true)
  })
})

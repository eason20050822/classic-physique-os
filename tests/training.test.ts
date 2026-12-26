import { describe, expect, it } from 'vitest'
import { lib } from '@/data'
import { loadGuide } from '@/data/load-guides'
import { effortValue, maxEstimate } from '@/features/workout/model'
import { copySet, readSet } from '@/features/workout/sets'
import { assess } from '@/lib/brain'
import { scheduleProgram } from '@/lib/schedule'
import { eligibleSwap, substituteItem, swapInfo } from '@/lib/substitution'
import {
  compareStrength,
  e1RM,
  isWork,
  prescription,
  previousSets,
  safeSwaps,
  sessionFor,
  taperItems,
  weeklyLoads,
} from '@/lib/training'
import { joints } from '@/types'
import type { Day, PlanItem, Profile, Recovery, TrainingSet } from '@/types'
import { profile } from './support/fixture'

const today = '2026-10-21'
const last = '2026-10-20'
const prior = '2026-10-13'
const rested: Recovery = {
  sleep: 8,
  quality: 5,
  stress: 1,
  soreness: 1,
  fatigue: 1,
  pain: { 肩: 0, 肘: 0, 腕: 0, 膝: 0, 踝: 0, 下背: 0 },
}
const item = (exerciseId = 'lat-01', patch: Partial<PlanItem> = {}): PlanItem => ({
  exerciseId,
  sets: 3,
  minReps: 8,
  maxReps: 10,
  rir: 2,
  rest: 90,
  ...patch,
})
const set = (kg = 50, reps = 10, rir = 2, exerciseId = 'lat-01'): TrainingSet => ({
  id: 'set-1',
  exerciseId,
  kg,
  reps,
  rir,
  warmup: false,
  rest: 90,
})
const repeat = (n: number, sample = set()) => Array.from({ length: n }, () => ({ ...sample }))
const day = (date: string, sets: TrainingSet[] = []): Day => ({
  date,
  meals: [],
  sets: sets.map((s, i) => ({ ...s, id: 'set-' + i })),
})
function makeProfile(days: Day[], items = [item()], date = today, recovery = rested) {
  const p = structuredClone(profile)
  p.programs = [
    {
      id: 'audit-routine',
      name: '训练核验',
      description: '固定动作与组数',
      days: [{ name: '混合训练', type: '全身', items }],
    },
  ]
  p.person.programId = 'audit-routine'
  p.days = [...days, { ...day(date), recovery: structuredClone(recovery) }]
  return p
}
function evaluate(p: Profile, date = today) {
  const brain = assess(p, date, lib)
  const advice = brain.session.items.map((i) => prescription(i, p, date, lib, brain))
  return { brain, advice, rx: advice[0] }
}

describe('e1RM 和余力标尺', () => {
  // 用预先算好的重量校对，含一次实举、半次余力、四舍五入和末端 12 次。
  it.each([
    [120.25, 1, 0, 120.25],
    [60, 1, 1, 64],
    [75, 8, 2, 100],
    [80, 6, 1.5, 100],
    [62.5, 5, 2, 77.1],
    [60, 10, 2, 84],
  ])('%d kg × %d，RIR %d → %d kg', (kg, reps, rir, expected) => {
    expect(e1RM(kg, reps, rir)).toBe(expected)
  })
  it.each([
    [0, 8, 2],
    [-1, 1, 0],
    [40, 0, 1],
    [40, 8, -0.5],
    [40, 10, 2.1],
    [Infinity, 1, 0],
    [40, NaN, 0],
    [40, 8, Infinity],
  ])('不估算无效或超范围的 %d × %d，RIR %d', (kg, reps, rir) => {
    expect(e1RM(kg, reps, rir)).toBeUndefined()
  })
  it.each([
    [0, 10, true],
    [1.5, 8.5, true],
    [2, 8, true],
    [4, 6, true],
    [4.1, 5.9, false],
    [10, 0, false],
  ] as const)('RIR %d 和 RPE %d 切换及重新保存后有效组归属不变', (rir, rpe, counts) => {
    const row = set(30, 2, rir)
    expect(effortValue('RIR', rir)).toBe(rir)
    expect(effortValue('RPE', rpe)).toBe(rir)
    const draft = copySet(row, 'RPE')
    expect(draft.effort).toBe(String(rpe))
    const saved = readSet(draft, 'RPE', row.id, row.exerciseId)
    expect(saved).toEqual(row)
    expect(isWork(saved)).toBe(counts)
    expect(isWork({ ...saved, warmup: true })).toBe(false)
  })
  it('逐动作匹配最佳有效组，用相对变化做等权平均，RIR 取同一组', () => {
    // 下拉 100 → 110（+10%，余力 −1），卧推 40 → 32（−20%，余力 +3）。
    const old = day(prior, [set(75, 8, 2), set(30, 9, 1, 'press-05'), set(120, 2, 0, 'quad-05')])
    const current = day(last, [
      set(82.5, 9, 1),
      set(85, 2, 0),
      set(24, 6, 4, 'press-05'),
      set(160, 2, 0, 'spine-03'),
      { ...set(180, 2, 0), warmup: true },
      set(170, 2, 4.1),
      set(140, 12, 1),
    ])
    expect(
      maxEstimate(
        lib.exercise['lat-01'],
        current.sets.filter((s) => s.exerciseId === 'lat-01'),
      ),
    ).toBe(110)
    const trend = compareStrength([current], [old], lib)
    expect(trend.strength).toBeCloseTo(-5, 9)
    expect(trend.rirDelta).toBe(1)
  })
  it('辅助、徒手、弹力带、控制动作、计时和距离组都不产生重量趋势', () => {
    const ids = ['lat-06', 'lat-04', 'grip-11', 'core-05', 'core-08', 'grip-07', 'grip-06', 'spine-10']
    const before = day(
      prior,
      ids.map((id) => set(10, 6, 2, id)),
    )
    const after = day(
      last,
      ids.map((id) => set(20, 6, 2, id)),
    )
    for (const s of after.sets) {
      expect(maxEstimate(lib.exercise[s.exerciseId], [s]), s.exerciseId).toBeUndefined()
    }
    expect(compareStrength([after], [before], lib)).toEqual({ strength: undefined, rirDelta: undefined })
  })
})

describe('滚动窗口和直接工作量', () => {
  it('只计入实际完成的主肌组，两个七天窗口互斥，不计入计划、热身和未来日志', () => {
    const press = set(40, 8, 4, 'press-05')
    const p = makeProfile(
      [
        day('2026-10-07', repeat(6, press)),
        day('2026-10-08', [press]),
        day('2026-10-14', repeat(2, press)),
        day('2026-10-15', [press]),
        day('2026-10-22', repeat(12, press)),
      ],
      [item('press-05', { sets: 10 })],
    )
    p.days.at(-1)!.sets = day(today, [
      { ...press, warmup: true },
      { ...press, rir: 4.1 },
      set(0, 20, 2, 'press-10'),
      set(10, 20, 2, 'grip-07'),
      set(15, 20, 2, 'grip-06'),
      set(40, 8, 2, 'lat-06'),
    ]).sets
    const { volume } = assess(p, today, lib)
    expect(volume.find((v) => v.muscle === '胸')).toMatchObject({ sets: 2, previous: 3 })
    expect(volume.filter((v) => v.sets).map((v) => [v.muscle, v.sets])).toEqual([
      ['胸', 2],
      ['背阔', 1],
      ['前臂', 2],
    ])
    expect(volume.reduce((sum, v) => sum + v.previous, 0)).toBe(3)
  })
  it('只有热身或 RIR 过高的记录不构成有效训练日，达到三天才给出低量提示', () => {
    const logs = ['2026-10-17', '2026-10-18', '2026-10-19'].map((date) =>
      day(date, [set(20, 4, 9), { ...set(), warmup: true }]),
    )
    const p = makeProfile(logs)
    const low = () => assess(p, today, lib).alerts.find((a) => a.key === 'low')
    expect(low()).toBeUndefined()
    for (const d of p.days.slice(0, 2)) d.sets[0].rir = 4
    expect(low()).toBeUndefined()
    p.days[2].sets[0].rir = 4
    expect(low()?.simple).toContain('补 1 组')
  })
  it('计划内剩余组只用于避免中途提醒补量，不能提前计入周容量', () => {
    const logs = [
      day('2026-10-17', repeat(6, set(50, 8, 2, 'press-05'))),
      day('2026-10-18', repeat(6, set(50, 8, 2, 'quad-04'))),
      day('2026-10-19', [
        ...repeat(4, set(8, 12, 2, 'draise-01')),
        ...repeat(6, set(40, 8, 2, 'ham-01')),
        ...repeat(3),
      ]),
    ]
    const p = makeProfile(logs)
    p.days.at(-1)!.sets = day(today, [set(), { ...set(), warmup: true }]).sets
    const b = assess(p, today, lib)
    expect(b.volume.find((v) => v.muscle === '背阔')?.sets).toBe(4)
    expect(b.alerts.some((a) => a.key === 'low')).toBe(false)
    p.programs[0].days[0].items[0].sets = 2
    expect(assess(p, today, lib).alerts.find((a) => a.key === 'low')?.title).toContain('背阔')
  })
  // 参考 src/data/evidence.ts 的本地分档，逐档列出新手四舍五入后的预期值。
  it.each([
    ['press-05', '胸', 1, 6, 14, 20],
    ['press-05', '胸', 0.99, 4, 10, 14],
    ['draise-01', '中束', 1, 4, 11, 16],
    ['draise-01', '中束', 0, 3, 8, 11],
    ['dpress-01', '前束', 1, 2, 7, 11],
    ['dpress-01', '前束', 0.5, 1, 5, 8],
  ] as const)('%s 对应 %s，训练 %d 年时的 MEV / MAV / MRV 临界状态', (id, muscle, years, mev, mav, mrv) => {
    const person = { ...profile.person, years }
    for (const [count, status, tone] of [
      [mev - 1, '偏少', 'blue'],
      [mev, '适中', 'green'],
      [mav, '适中', 'green'],
      [mav + 1, '偏高', 'gold'],
      [mrv - 1, '偏高', 'gold'],
      [mrv, '过量', 'red'],
      [mrv + 1, '过量', 'red'],
    ] as const) {
      const logs = day(today, repeat(count, set(20, 8, 2, id)))
      const v = weeklyLoads([logs], [], lib, person).find((row) => row.muscle === muscle)
      expect(v, count + ' 组').toEqual({ muscle, sets: count, previous: 0, mev, mav, mrv, status, tone })
    }
  })
  it('MAV 上沿仍可进阶，超上沿暂缓，达到 MRV 后触发减量', () => {
    for (const [n, title, deload] of [
      [14, '尝试进阶', false],
      [15, '本次不加量', false],
      [20, '保留体力', true],
    ] as const) {
      const p = makeProfile([day('2026-10-16', repeat(n - 3, set(20, 8, 2, 'lat-02'))), day(last, repeat(3))])
      const { brain, rx } = evaluate(p)
      expect(brain.deload, n + ' 组').toBe(deload)
      expect(rx.title, n + ' 组').toBe(title)
    }
  })
})

describe('渐进与减量决策', () => {
  it('首次忽略热身，日后只用更早同动作的正式组并保留组序', () => {
    const p = makeProfile([
      day('2026-10-22', [set(110)]),
      day(prior, [set(35)]),
      day(last, [{ ...set(80), warmup: true }, set(28, 6, 3, 'lat-02')]),
      day('2026-10-19', [set(40), set(35)]),
    ])
    p.days.at(-1)!.sets = [set(90)]
    const logs = previousSets(p, today, 'lat-01')
    expect(logs.map((log) => [log.date, log.sets.map((s) => s.kg)])).toEqual([
      ['2026-10-19', [40, 35]],
      [prior, [35]],
    ])
    const fresh = makeProfile([day(last, [{ ...set(), warmup: true }])])
    expect(evaluate(fresh).rx.title).toBe('先定起点')
  })
  it.each([
    [5, 5.25],
    [50, 52],
    [120, 122.5],
  ])('同重量 %d kg 全组达标才建议试 %d kg', (kg, expected) => {
    const p = makeProfile([day(last, [{ ...set(180), warmup: true }, ...repeat(3, set(kg))])])
    const { rx } = evaluate(p)
    expect(rx.title).toBe('尝试进阶')
    expect(rx.simple).toContain(expected.toFixed(2) + ' kg')
  })
  it('有余力但尚未达到次数上限时先加次数，缺组或缺恢复信息不加重', () => {
    const more = evaluate(makeProfile([day(last, repeat(3, set(50, 9)))])).rx
    expect(more.simple).toContain('多做 1 次')
    const incomplete = day(last, [{ ...set(), warmup: true }, ...repeat(2)])
    expect(evaluate(makeProfile([incomplete])).rx.title).not.toBe('尝试进阶')
    const waiting = evaluate(makeProfile([day(last, repeat(3))], [item()], today, {}))
    expect(waiting.brain.confidence).toBe('待记录')
    expect(waiting.rx.title).toBe('本次不加量')
    const limited = evaluate(makeProfile([day(last, repeat(3))], [item()], today, { sleep: 8 }))
    expect(limited.brain.confidence).toBe('有限')
    expect(limited.rx.title).not.toBe('尝试进阶')
  })
  it('后组未达到下限且已力竭时，不让最好一组触发再加一次', () => {
    const p = makeProfile([day(last, [set(50, 9, 2), set(50, 6, 0), set(50, 4, 0)])])
    const { brain, rx } = evaluate(p)
    expect(rx.tone).toBe('gold')
    expect(rx.simple).not.toMatch(/多做|试 \d+(\.\d+)? kg/)
    expect(brain.alerts.map((a) => a.simple).join('')).not.toContain('多做 1 次')
  })
  it('顶组后大幅降重的三组不能充当顶组重量完成的三组', () => {
    const p = makeProfile([day(last, [set(80), set(50), set(20)])])
    const { rx } = evaluate(p)
    expect(rx.title).not.toBe('尝试进阶')
    expect(rx.simple).not.toContain('82.50 kg')
  })
  it('不能建议超过训练记录允许的 1500 kg', () => {
    const p = makeProfile([day(last, repeat(3, set(1500)))])
    const { rx } = evaluate(p)
    expect(rx.title).not.toBe('尝试进阶')
    expect(rx.simple).toContain('保持原负荷')
    for (const match of rx.simple.matchAll(/(\d+(?:\.\d+)?)\s*kg/g)) {
      expect(Number(match[1])).toBeLessThanOrEqual(1500)
    }
  })
  it('同一周两次训练，最近一次同重少做且余力更少时保守处理', () => {
    const p = makeProfile([day('2026-10-16', [set(50, 11, 3)]), day(last, repeat(3))])
    const { brain, rx } = evaluate(p)
    expect(brain.strength).toBeUndefined()
    expect(rx.tone).toBe('gold')
    expect(rx.simple).not.toMatch(/多做|52\.00 kg/)
  })
  it('恰降 5% 且均睡短于 7 小时未跨越减量线，降至 94% 则触发', () => {
    // e1RM 分别 70 → 66.5 和 70 → 65.8。
    for (const [kg, change, deload] of [
      [47.5, -5, false],
      [47, -6, true],
    ] as const) {
      const p = makeProfile([day(prior, [set()]), day(last, repeat(3, set(kg)))], [item()], today, {
        ...rested,
        sleep: 6.9,
      })
      const { brain } = evaluate(p)
      expect(brain.strength).toBe(change)
      expect(brain.deload).toBe(deload)
    }
  })
  it.each([
    ['力量下降', set(), set(45), -10, 0],
    ['余力下降', set(50, 8, 4), set(), 0, -2],
  ] as const)('%s 时战备、总提醒和个别动作处方均不鼓励进阶', (_, old, recent, strength, rirDelta) => {
    const p = makeProfile([day(prior, [old]), day(last, repeat(3, recent))])
    const { brain, rx } = evaluate(p)
    expect(brain.strength).toBeCloseTo(strength, 9)
    expect(brain.rirDelta).toBe(rirDelta)
    expect(rx.title).toBe('本次不加量')
    expect(brain.readinessText).not.toMatch(/可尝试进阶/)
    expect(brain.alerts.map((a) => a.simple).join('')).not.toMatch(/多做 1 次|补 1 组/)
  })
  it('不适时避开对应动作且其他动作不加量，重度不适优先停练且无替换', () => {
    const p = makeProfile(
      [day(last, [...repeat(3), ...repeat(3, set(20, 10, 2, 'quad-04'))])],
      [item(), item('quad-04')],
      today,
      { ...rested, pain: { 肩: 2 } },
    )
    const mild = evaluate(p)
    expect(mild.brain.swaps.map((s) => s.to.id)).toEqual(['lat-02'])
    expect(mild.advice[0].simple).toContain('跳过')
    expect(mild.advice[1].title).toBe('本次不加量')
    p.days.at(-1)!.recovery!.pain = { 肩: 7 }
    const severe = evaluate(p)
    expect(severe.brain.pause).toBe(true)
    expect(severe.brain.swaps).toEqual([])
    for (const a of severe.advice) {
      expect(a.tone).toBe('red')
      expect(a.simple).toMatch(/停/)
    }
  })
  it('主动休息日不推荐避痛替换和进阶', () => {
    const p = makeProfile([day(last, repeat(3))], [item()], today, { ...rested, pain: { 肩: 2 } })
    p.days.at(-1)!.dayType = '休息'
    const { brain, rx } = evaluate(p)
    expect(brain.swaps).toEqual([])
    expect(rx.title).toContain('休息')
  })
})

describe('负重口径、助力方向与非次数动作', () => {
  it('区分含杆总重、单只哑铃、单片捏持、无杆器械与自由端装片', () => {
    const guide = (id: string) => loadGuide(lib.exercise[id])
    expect(guide('press-05').loadLabel).toBe('含杆总重')
    expect(guide('spine-04').loadLabel).toBe('含杆总重')
    expect(guide('grip-07').loadLabel).toContain('片')
    for (const id of ['draise-11', 'curl-09', 'press-01', 'grip-06', 'spine-10']) {
      expect(guide(id).loadLabel, id).toBe('单只重量')
      expect(guide(id).note, id).not.toContain('杠铃')
    }
    expect(guide('core-05').note).not.toContain('杠铃')
    expect(guide('core-05').note).toContain('0')
    for (const id of ['row-09', 'dpress-05']) {
      expect(guide(id).note, id).not.toContain('两侧片重')
      expect(guide(id).note, id).toMatch(/自由端|单端|一端|杠端/)
    }
  })
  it('助力引体达到上限后只降低辅助，难度过高则增加辅助', () => {
    expect(loadGuide(lib.exercise['lat-06'])).toMatchObject({
      isAssisted: true,
      estimate: false,
      loadLabel: '辅助重量',
    })
    const assisted = (kg: number, reps: number, rir: number) =>
      evaluate(makeProfile([day(last, repeat(3, set(kg, reps, rir, 'lat-06')))], [item('lat-06')])).rx
    expect(assisted(20, 10, 2).simple).toMatch(/减少辅助|降低辅助|减小辅助/)
    expect(assisted(15, 6, 0).simple).toMatch(/增[加大].{0,4}(辅助|助力)|调高.{0,4}(辅助|助力)/)
    expect(assisted(0, 10, 2).simple).not.toMatch(/减少辅助|降低辅助|减小辅助/)
  })
  it.each([
    ['grip-06', '米'],
    ['core-07', '秒'],
  ])('%s 用 %s，首次取下沿，再次不超过上沿，减载缩短', (id, unit) => {
    const target = item(id, { minReps: 10, maxReps: 20, sets: 4 })
    const logs = day(last, [set(15, 25, 2, id)])
    const start = evaluate(makeProfile([], [target])).rx
    const capped = evaluate(makeProfile([logs], [target])).rx
    const reduced = evaluate(makeProfile([logs], [target], today, { ...rested, pain: { 膝: 4 } }))
    expect(start.simple).toContain('10 ' + unit)
    expect(capped.simple).toContain('20 ' + unit)
    expect(reduced.brain.deload).toBe(true)
    expect(reduced.rx.simple).toContain('14 ' + unit)
    expect(reduced.rx.simple).not.toMatch(/次余力|多做|kg/)
  })
  const mixed = [item('grip-06', { sets: 4 }), item('core-07', { sets: 4 }), item('lat-01', { sets: 4 })]
  it('赛前第六天总组数只减一次，行走和等长提示各自单位', () => {
    const date = '2026-11-16'
    const { brain, advice } = evaluate(makeProfile([], mixed, date), date)
    expect(brain.session.items.map((i) => i.sets)).toEqual([2, 2, 2])
    expect(advice[0].simple).toContain('米')
    expect(advice[1].simple).toContain('秒')
    expect(advice[2].simple).toContain('2 组')
    for (const a of advice.slice(0, 2)) expect(a.simple).not.toContain('次余力')
  })
  it('赛前日历已提示优先休息时，动作处方不能仍然要求完成组数', () => {
    const date = '2026-11-16'
    const p = makeProfile([], mixed, date, { ...rested, pain: { 膝: 4 } })
    const { brain, advice } = evaluate(p, date)
    expect(brain.alerts.find((a) => a.key === 'stage')?.simple).toContain('休息')
    for (const a of advice) expect(a.simple).toMatch(/休息|停练|跳过/)
  })
  it('赛前出现轻度肩部不适时，全局战备、关节提醒与替换入口遵守优先休息', () => {
    const date = '2026-11-16'
    const p = structuredClone(profile)
    p.days = [{ ...day(date), recovery: { ...rested, pain: { 肩: 2 } } }]
    const { brain, advice } = evaluate(p, date)
    expect(brain.pause).toBe(false)
    expect(brain.dayType).toBe('休息')
    expect(brain.readinessText).toContain('休息')
    expect(brain.swaps).toEqual([])
    expect(brain.alerts.find((a) => a.key === 'joint')?.simple).toContain('休息')
    for (const a of advice) expect(a.simple).toContain('休息')
  })
})

describe('避痛替换与改练', () => {
  // 单独按动作卡的执行方式判定计量，不能拿 loadGuide 自身当作替换的预期值。
  const seconds = ['core-07', 'core-09', 'core-10', 'core-11', 'grip-07', 'grip-08', 'hip-09', 'spine-11']
  const meters = ['grip-06', 'spine-10']
  const unit = (id: string) => (seconds.includes(id) ? '秒' : meters.includes(id) ? '米' : '次')
  it('逐项核对动作库实际单位，非次数项目不估 e1RM', () => {
    for (const ex of lib.exercises) {
      const guide = loadGuide(ex)
      expect(guide.unit, ex.id).toBe(unit(ex.id))
      if (unit(ex.id) !== '次') expect(guide.estimate, ex.id).toBe(false)
    }
  })
  it('逐个动作及全套模板遍历六处关节所有组合，结果唯一、同主肌、同计量，且避开所有已报不适', () => {
    const sessions = [
      ...lib.exercises.map((ex) => [ex.id]),
      ...lib.programs.flatMap((p) => p.days.map((d) => d.items.map((i) => i.exerciseId))),
    ]
    const violations: string[] = []
    for (let mask = 0; mask < 64; mask++) {
      const sore = joints.filter((_, index) => (mask & (1 << index)) !== 0)
      for (const ids of sessions) {
        const sources = new Set<string>()
        const occupied = new Set(ids)
        for (const { from, to, joints: active } of safeSwaps(ids, sore, lib)) {
          const hits = from.caution.filter((joint) => sore.includes(joint))
          if (
            !ids.includes(from.id) ||
            sources.has(from.id) ||
            occupied.has(to.id) ||
            !hits.length ||
            hits.join() !== active.join() ||
            from.muscle !== to.muscle ||
            unit(from.id) !== unit(to.id) ||
            to.caution.some((joint) => sore.includes(joint))
          ) {
            violations.push(sore.join('/') + ' ' + ids.join() + ' ' + from.id + ' → ' + to.id)
          }
          sources.add(from.id)
          occupied.add(to.id)
        }
      }
    }
    expect(violations).toEqual([])
  })
  it('重复来源不重复建议，优先相近路径，候选用完不强配', () => {
    const picked = safeSwaps(['press-01', 'press-01', 'press-02', 'press-03'], ['肩'], lib)
    expect(picked.map((s) => s.to.id)).toEqual(['press-11', 'fly-10'])
    expect(new Set(picked.map((s) => s.from.id)).size).toBe(2)
    expect(safeSwaps(['lat-01', 'lat-02', 'lat-03', 'lat-11'], ['肩'], lib)).toEqual([])
    expect(safeSwaps(['lat-01'], [], lib)).toEqual([])
    const ex = lib.exercise
    expect(eligibleSwap(ex['quad-01'], ex['quad-09'], ['膝'])).toBe(false)
    expect(eligibleSwap(ex['spine-03'], ex['spine-09'], ['下背'])).toBe(false)
    expect(eligibleSwap(ex['grip-09'], ex['grip-13'], ['腕'])).toBe(false)
    expect(eligibleSwap(ex['grip-07'], ex['grip-06'], ['腕'])).toBe(false)
    expect(swapInfo(ex['grip-07'], ex['grip-06'])).toMatchObject({ sameTarget: true, sameUnit: false })
  })
  it('自选跨单位改练重置剂量，不污染原计划和已完成的记录', () => {
    const original = item('grip-07', { minReps: 30, maxReps: 60, sets: 4, rir: 1 })
    const p = makeProfile([], [original])
    const log = set(10, 30, 2, 'grip-07')
    p.days[0].sets.push({ ...log })
    p.days[0].substitutions = { 'grip-07': 'grip-06' }
    const { brain, rx } = evaluate(p)
    expect(brain.session.items[0]).toEqual(item('grip-06', { minReps: 10, maxReps: 20, sets: 2, rir: 3 }))
    expect(rx.simple).toContain('10 米')
    expect(p.days[0].sets).toEqual([log])
    expect(p.programs[0].days[0].items[0]).toMatchObject({
      exerciseId: 'grip-07',
      minReps: 30,
      maxReps: 60,
      sets: 4,
      rir: 1,
    })
    expect(substituteItem(item('grip-06'), 'grip-08', lib)).toMatchObject({
      minReps: 5,
      maxReps: 10,
      sets: 2,
      rir: 3,
    })
    expect(substituteItem(original, 'grip-02', lib)).toMatchObject({
      minReps: 6,
      maxReps: 10,
      sets: 2,
      rir: 3,
    })
  })
})

describe('排课与训练历史', () => {
  it('倒序插入训练块后，历史、单日覆盖和已安排的未来课表互不改写', () => {
    const p = structuredClone(profile)
    p.days = [
      day(last, [set()]),
      {
        ...day('2026-10-22'),
        programId: 'classic',
        sessionIndex: 2,
        substitutions: { 'lat-01': 'lat-02' },
      },
    ]
    scheduleProgram(p, lib, '2026-10-24', 'upper-lower', 1)
    scheduleProgram(p, lib, last, 'compact', 3)
    const selected = (date: string) => {
      const result = sessionFor(p, date, lib)
      return [result.plan.id, result.sessionIndex, result.dayType]
    }
    expect(selected('2026-08-02')).toEqual(['classic', 6, '休息'])
    expect(selected('2026-10-19')).toEqual(['classic', 0, '推'])
    expect(selected(last)).toEqual(['compact', 3, '全身'])
    expect(selected(today)).toEqual(['compact', 4, '休息'])
    expect(selected('2026-10-22')).toEqual(['classic', 2, '拉'])
    expect(sessionFor(p, '2026-10-22', lib).session.items[0].exerciseId).toBe('lat-02')
    expect(selected('2026-10-23')).toEqual(['compact', 6, '休息'])
    expect(selected('2026-10-24')).toEqual(['upper-lower', 1, '腿'])
    expect(selected('2026-10-25')).toEqual(['upper-lower', 2, '休息'])
    expect(p.days[0].sets).toEqual(day(last, [set()]).sets)
  })
  it('巅峰周按整堂课向下取整，保留原动作顺序与更高余力，不改写母版', () => {
    const routine = [
      item('lat-01', { sets: 4 }),
      item('lat-02', { sets: 4, rir: 4 }),
      item('row-01'),
      item('row-02'),
    ]
    const original = structuredClone(routine)
    expect(taperItems(routine, -5)).toEqual([])
    expect(taperItems(routine, 15)).toEqual([
      { ...routine[0], sets: 1, rir: 3 },
      { ...routine[1], sets: 1 },
    ])
    expect(taperItems(routine, 40).map((i) => i.sets)).toEqual([2, 1, 1, 1])
    expect(taperItems(routine, 120).map((i) => i.sets)).toEqual([4, 4, 3, 3])
    expect(routine).toEqual(original)
    const p = makeProfile([], routine, '2026-11-20')
    p.days[0].dayType = '拉'
    expect(sessionFor(p, '2026-11-20', lib)).toMatchObject({
      dayType: '休息',
      session: { items: [], type: '休息' },
    })
  })
})

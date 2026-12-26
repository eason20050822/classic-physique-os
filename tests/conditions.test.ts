import { describe, expect, it } from 'vitest'
import type { Day, Health, LabRanges } from '@/types'
import { DaySchema } from '@/types'
import { labFlags } from '@/data/health'
import { emptyDay } from '@/lib/time'
const reading = (health: Health, labRanges?: LabRanges): Day => ({
  ...emptyDay('2026-10-09'),
  health,
  labRanges,
})
describe('实验室数据的边界', () => {
  it('实验室独有的参考范围按日期匹配，不继承到下一份化验单', () => {
    const custom = reading(
      { alt: 70, testosterone: 25, estradiol: 62 },
      { alt: { high: 50 }, testosterone: { low: 10, high: 31 }, estradiol: { low: 71 } },
    )
    expect(labFlags(custom, '男').map((f) => f.key)).toEqual(['alt', 'estradiol'])
    expect(labFlags(reading({ alt: 70, testosterone: 25, estradiol: 62 }), '男')).toEqual([])
  })
  it('不以自定义区间隐藏需要先复核的危险数值', () => {
    const day = reading({ sbp: 180, glucose: 3.7 }, { sbp: { high: 200 }, glucose: { low: 1 } })
    expect(labFlags(day, '女').map((f) => f.urgent)).toEqual([true, true])
    expect(labFlags(reading({ dbp: 120 }), '男')[0].urgent).toBe(true)
  })
  it('输入错误区间会被挡住', () => {
    expect(DaySchema.safeParse(reading({ tsh: 2 }, { tsh: { low: 10, high: 2 } })).success).toBe(false)
    expect(DaySchema.safeParse(reading({ glucose: 110 })).success).toBe(false)
  })
})

import { describe, it, expect } from 'vitest'
import { forceValue } from '@/data/mechanics'
describe('机械受力示意', () => {
  it('垂直与水平的力臂极值', () => {
    expect(forceValue('重力垂直', 10, 0)).toBe(0)
    expect(forceValue('重力垂直', 10, 90)).toBe(34.3)
    expect(forceValue('弧形杠杆', 20, 30)).toBe(forceValue('弧形杠杆', 20, 150))
  })
  it('导轨与滑轮不混用单位', () => {
    expect(forceValue('直线导轨', 100, 30)).toBe(490.5)
    expect(forceValue('滑轮牵引', 100, 90, 2)).toBe(147.2)
    expect(forceValue('滑轮牵引', 100, 90, 0)).toBeUndefined()
    expect(forceValue('凸轮传动', 10, 10)).toBe(9.8)
    expect(forceValue('人体支撑', 50, 20)).toBe(98.1)
    expect(forceValue('穿戴辅助', 100, 45)).toBeUndefined()
  })
})

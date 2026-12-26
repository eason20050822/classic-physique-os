import { it, expect, describe } from 'vitest'
import { assessLook } from '@/lib/stage'
describe('舞台外观复核', () => {
  const flat = { fullness: 1, retention: 1, vascularity: 4 }
  it('缺失资料、冲突和暂停优先于外观标签', () => {
    expect(assessLook({}, 80, 80).title).toBe('先补记录')
    expect(assessLook(flat, 80, 0).title).toBe('先补记录')
    expect(assessLook(flat, 80, 81, true).title).toBe('先查安全')
    expect(assessLook(flat, 78, 81).title).toBe('先查安全')
    expect(assessLook(flat, 80, 80).title).toBe('信号不一致')
  })
  it('三类信号都可被触发', () => {
    expect(assessLook(flat, 80, 80.4).en).toBe('Flat')
    expect(assessLook({ ...flat, fullness: 5 }, 80, 80).en).toBe('Full & Dry')
    expect(assessLook({ fullness: 4, retention: 4, vascularity: 2 }, 80.3, 80).en).toBe('Spilled Over')
  })
})

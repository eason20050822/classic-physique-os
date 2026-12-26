import { describe, it, expect } from 'vitest'
import { isoDate, PhotoSchema } from '@/types'
import { weightCap, weightSeries } from '@/lib/physique'
import { e1RM } from '@/lib/training'
import { addDays, emptyDay } from '@/lib/time'
import { cloudPayload, withDevicePhotos } from '@/state/photos'
import type { Profile } from '@/types'

describe('基础契约', () => {
  it('日期独立于本地夏令时，跳过未录入日', () => {
    expect(isoDate.safeParse('2026-02-29').success).toBe(false)
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    const data = ['2026-12-01', '2026-12-08', '2026-12-09'].map((d, i) => ({
      ...emptyDay(d),
      weight: 60 + i,
    }))
    expect(weightSeries(data, '2026-12-10', 1)[0]).toMatchObject({ count: 2, avg: 61.5 })
  })
  it('限重按组别查表且含边界', () => {
    expect(weightCap(180.3)).toBe(99.3)
    expect(weightCap(180.31)).toBe(103)
    expect(weightCap(180.3, 'npc')).toBe(94.8)
    expect(weightCap(201)).toBe(128.8)
    expect(e1RM(0, 10)).toBeUndefined()
  })
  it('本地图片不上传，收到同步记录可原位恢复', () => {
    const original = {
      days: [
        {
          ...emptyDay('2026-12-09'),
          checkIn: {
            photos: { 正面: 'demo-1-1' },
            fullness: 4,
            dryness: 3,
            separation: 4,
            pump: 2,
            notes: '',
          },
        },
      ],
    } as Profile
    const remote = cloudPayload(original)
    expect(remote.days[0].checkIn?.photos).toEqual({})
    remote.days = []
    expect(withDevicePhotos(remote, original).days[0].checkIn?.photos.正面).toBe('demo-1-1')
    expect(PhotoSchema.safeParse('https://example.org/pic.png').success).toBe(false)
  })
})

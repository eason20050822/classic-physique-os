import type { Profile } from '@/types'
import { emptyDay } from '@/lib/time'
export function cloudPayload(profile: Profile) {
  const copy = structuredClone(profile)
  for (const day of copy.days) if (day.checkIn) day.checkIn.photos = {}
  return copy
}
export function withDevicePhotos(incoming: Profile, local?: Profile) {
  const clean = cloudPayload(incoming)
  if (!local) return clean
  const days = new Map(clean.days.map((d) => [d.date, d]))
  for (const saved of local.days) {
    if (!saved.checkIn || !Object.keys(saved.checkIn.photos).length) continue
    const day = days.get(saved.date) ?? emptyDay(saved.date)
    day.checkIn = { ...(day.checkIn ?? saved.checkIn), photos: { ...saved.checkIn.photos } }
    if (!days.has(saved.date)) clean.days.push(day)
  }
  clean.days.sort((a, b) => a.date.localeCompare(b.date))
  return clean
}

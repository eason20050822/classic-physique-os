import type { Profile, Library } from '@/types'
import { diffDays } from './time'

// Only call on the mutable draft inside editProfile. A new block leaves
// completed sets and any later, explicitly scheduled blocks intact.
export function scheduleProgram(p: Profile, lib: Library, date: string, id: string, startIndex = 0) {
  const programs = [...p.programs, ...lib.programs]
  const previous = programs.find((plan) => plan.id === p.person.programId)
  const next = programs.find((plan) => plan.id === id)
  if (!previous || !next || !Number.isInteger(startIndex) || !next.days[startIndex])
    throw new Error('计划或训练日不存在')
  const baseline = '1900-01-01'
  const count = previous.days.length
  const origin = ((diffDays(baseline, p.person.start) % count) + count) % count
  const schedule = p.schedule?.length
    ? [...p.schedule]
    : [{ date: baseline, programId: previous.id, startIndex: origin }]
  p.schedule = [...schedule.filter((block) => block.date !== date), { date, programId: id, startIndex }].sort(
    (a, b) => a.date.localeCompare(b.date),
  )
  p.person.programId = p.schedule.at(-1)!.programId
  const day = p.days.find((d) => d.date === date)
  if (day) {
    delete day.programId
    delete day.sessionIndex
    delete day.dayType
    delete day.substitutions
  }
}
export function isProgramUsed(p: Profile, id: string) {
  return (
    p.person.programId === id ||
    !!p.schedule?.some((block) => block.programId === id) ||
    p.days.some((d) => d.programId === id)
  )
}

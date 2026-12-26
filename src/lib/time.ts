import type { Day, Profile } from '@/types'
export function today() {
  const now = new Date()
  return new Date(now.valueOf() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export function addDays(date: string, delta: number) {
  return new Date(Date.parse(date) + Math.round(delta) * 86400000).toISOString().slice(0, 10)
}
export function diffDays(a: string, b: string) {
  return Math.round((Date.parse(a) - Date.parse(b)) / 86400000)
}
export function dayLabel(iso: string) {
  return +iso.slice(5, 7) + '月' + +iso.slice(8) + '日  周' + '日一二三四五六'[new Date(iso).getUTCDay()]
}
export function uid() {
  return (
    'f-' +
    (globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2))
  )
}
export function emptyDay(date: string): Day {
  return { date, sets: [], meals: [] }
}
export function getDay(profile: Profile, date: string): Day {
  return profile.days.find((d) => d.date === date) ?? emptyDay(date)
}
export function windowDays(profile: Profile, date: string, n: number) {
  const start = addDays(date, 1 - n)
  return profile.days
    .filter((d) => d.date >= start && d.date <= date)
    .sort((a, b) => a.date.localeCompare(b.date))
}
export function lastWeight(profile: Profile, date: string) {
  return (
    profile.days
      .filter((d) => d.date <= date && d.weight !== undefined)
      .sort((a, b) => b.date.localeCompare(a.date))[0]?.weight ?? profile.person.weight
  )
}
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max))
export const round = (v: number, n = 1) => Math.round(v * 10 ** n) / 10 ** n
// Remove binary residue from derived values before exact threshold comparisons.
// Ten decimal places keep more than the resolution of the input measurements.
export const normalized = (value: number) => round(value, 10)
export function mean(values: (number | undefined)[]) {
  const arr = values.filter((n): n is number => n !== undefined && Number.isFinite(n))
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : undefined
}
export const fmt = (v: number | undefined, n = 1) =>
  v === undefined || !Number.isFinite(v) ? '—' : v.toFixed(n)
export const signed = (v: number | undefined, n = 1) =>
  v === undefined || !Number.isFinite(v) ? '—' : (v > 0 ? '+' : '') + v.toFixed(n)

import { loadGuide } from '@/data/load-guides'
import { eligibleSwap, swapInfo } from '@/lib/substitution'
import type { Brain, Exercise, Library } from '@/types'

export function differences(from: Exercise, to: Exercise) {
  const info = swapInfo(from, to)
  const details = [info.label]
  if (!info.samePattern && !info.label.includes('路径')) details.push('路径变化')
  if (!info.sameUnit) details.push(loadGuide(from).unit + ' → ' + loadGuide(to).unit)
  return details.join(' · ')
}

export function replacements(ex: Exercise, brain: Brain, lib: Library) {
  const { session, plan, sessionIndex, pause, dayType, soreJoints } = brain
  const scheduled = plan.days[sessionIndex].items
  const index = session.items.findIndex((i) => i.exerciseId === ex.id)
  const item = session.items[index]
  const active = dayType !== '休息' && !pause
  const used = new Set(session.items.map((i) => i.exerciseId))
  const eligible = (from: Exercise, to: Exercise) => !soreJoints.length || eligibleSwap(from, to, soreJoints)

  // Resolve from both ends: users can return via a saved link to the original
  // as well as via today's substituted movement. Only the displayed ID can be
  // passed to swapToday, including after multiple replacements of one slot.
  const slot = item ? index : scheduled.findIndex((i) => i.exerciseId === ex.id)
  const original = lib.exercise[scheduled[slot]?.exerciseId]
  const current = lib.exercise[session.items[slot]?.exerciseId]
  const change =
    original && current && current.id !== original.id
      ? {
          original,
          current,
          canUndo: active && !used.has(original.id) && eligible(current, original),
        }
      : undefined
  const coach = brain.swaps.find((s) => s.from.id === ex.id)
  const suggestions = [...new Set(coach ? [coach.to.id, ...ex.alternatives] : ex.alternatives)]
  const rows = suggestions
    .map((id) => lib.exercise[id])
    .filter((to) => to && eligible(ex, to))
    .map((to) => ({
      to,
      coach: coach?.to.id === to.id,
      inPlan: dayType !== '休息' && used.has(to.id),
      canSwap: !!item && active && !used.has(to.id),
      undo: change?.original.id === to.id,
      label: differences(ex, to),
    }))
  return {
    item: dayType === '休息' ? undefined : item,
    change,
    active,
    rows,
    hidden: suggestions.length - rows.length,
    available: rows.some((r) => r.canSwap) || !!(item && change?.canUndo),
  }
}
export type Replacements = ReturnType<typeof replacements>

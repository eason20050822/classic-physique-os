import { eligibleSwap } from '@/lib/substitution'
import { editDay, getState, notify } from './index'
export type SwapRequest = { from: string; to: string }

// Map displayed IDs back to the original program slots so a second replacement
// updates the same slot. Never rewrite sets that were already recorded.
export function swapToday(changes: SwapRequest[]) {
  const { brain, lib, day } = getState()
  if (brain.pause || brain.dayType === '休息') {
    notify('今天先休息，恢复后再调整训练。', 'gold')
    return false
  }
  if (!changes.length) return false
  const next = { ...day.substitutions }
  const source = brain.plan.days[brain.sessionIndex]
  const used = new Set(brain.session.items.map((v) => v.exerciseId))
  const touched = new Set<string>()
  for (const { from, to } of changes) {
    const at = brain.session.items.findIndex((v) => v.exerciseId === from)
    const a = lib.exercise[from],
      b = lib.exercise[to]
    if (at < 0 || touched.has(from) || !a || !b || used.has(to)) {
      notify('计划已经变化或包含同一动作，请重新选择。', 'gold')
      return false
    }
    if (
      !a.alternatives.includes(to) &&
      !brain.swaps.some((s) => s.from.id === from && s.to.id === to) &&
      source.items[at].exerciseId !== to
    ) {
      notify('请选择卡片列出的替代动作。', 'gold')
      return false
    }
    if (brain.soreJoints.length && !eligibleSwap(a, b, brain.soreJoints)) {
      notify('这个替换可能改变负荷或涉及不适部位，请先跳过。', 'gold')
      return false
    }
    const original = source.items[at].exerciseId
    if (original === to) delete next[original]
    else next[original] = to
    used.delete(from)
    used.add(to)
    touched.add(from)
  }
  const success = editDay((d) => {
    d.substitutions = next
    d.programId = brain.plan.id
    d.sessionIndex = brain.sessionIndex
  })
  if (success) notify('已替换今天的 ' + changes.length + ' 个动作，原有记录保留。先空载试做，仍痛就停。')
  return success
}
export function applyCoachSwaps() {
  return swapToday(getState().brain.swaps.map((s) => ({ from: s.from.id, to: s.to.id })))
}

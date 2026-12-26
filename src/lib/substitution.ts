import { loadGuide } from '@/data/load-guides'
import type { Exercise, Joint, Library, PlanItem } from '@/types'

// Related movements can be useful when equipment is busy. They do not always
// preserve the same target, joint pattern or unit, so explicit selection matters.
const groupById = new Map<string, string>()
const families: [string, string, number[]][] = [
  ['calf', '踝背屈', [9, 10, 12]],
  ['calf', '提踵', [1, 2, 3, 4, 5, 6, 7, 8, 11]],
  ['core', '真空腹', [9, 10, 11]],
  ['core', '卷腹', [1, 2, 3, 4]],
  ['core', '躯干稳定', [5, 6, 7, 8]],
  ['dpress', '肩胛上提', [10, 12, 13]],
  ['dpress', '抬臂上转', [11]],
  ['dpress', '前平举', [7, 8, 9]],
  ['dpress', '向上推举', [1, 2, 3, 4, 5, 6]],
  ['draise', '侧平举', [1, 2, 3, 4, 5, 6]],
  ['draise', '后束水平外展', [7, 8, 9, 10, 11]],
  ['grip', '肘屈', [1]],
  ['grip', '腕屈', [2, 4]],
  ['grip', '腕伸', [3, 5]],
  ['grip', '握持', [6, 7, 8]],
  ['grip', '前臂旋前', [9, 12, 14]],
  ['grip', '前臂旋后', [10, 13, 15]],
  ['grip', '伸指', [11]],
  ['hip', '外展与外旋', [1, 3, 5, 7, 8]],
  ['hip', '内收', [2, 4, 6, 9, 10, 11]],
  ['ham', '屈膝', [1, 2, 3, 4, 9, 10, 11]],
  ['ham', '屈伸髋', [5, 6, 7, 8]],
  ['lat', '向下拉', [1, 2, 3, 4, 5, 6, 10, 11]],
  ['lat', '直臂肩伸', [7, 8, 9]],
  ['glute', '臀推与髋伸', [1, 2, 3, 4, 5, 6, 10]],
  ['glute', '跨步蹲起', [7, 8, 9, 11]],
  ['spine', '背伸', [1, 2, 8]],
  ['spine', '髋铰链', [3, 4, 5, 6, 7]],
  ['spine', '躯干稳定', [9, 10, 11]],
  ['quad', '蹲与推', [1, 2, 3, 5, 6, 7, 8, 9, 11, 12, 13]],
  ['quad', '伸膝', [4, 10]],
  ['fly', '推胸', [10, 11]],
  ['press', '推胸', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
]
for (const [prefix, group, ids] of families) {
  for (const i of ids) groupById.set(prefix + '-' + String(i).padStart(2, '0'), group)
}
export function swapInfo(from: Exercise, to: Exercise) {
  const sameTarget = from.muscle === to.muscle
  const samePattern =
    (groupById.get(from.id) ?? from.id.split('-')[0]) === (groupById.get(to.id) ?? to.id.split('-')[0])
  const fromUnit = loadGuide(from).unit
  const toUnit = loadGuide(to).unit
  const sameUnit = fromUnit === toUnit
  const sameCurve = from.curve === to.curve
  const label = !sameTarget
    ? '改练' + to.muscle
    : !sameUnit
      ? '改用' + toUnit + '记录'
      : !samePattern
        ? '同主肌 · 路径变化'
        : sameCurve
          ? '同主肌 · 同曲线类型'
          : '同主肌 · 曲线变化'
  return { sameTarget, samePattern, sameUnit, sameCurve, label }
}
export function eligibleSwap(from: Exercise, to: Exercise, sore: Joint[]) {
  if (to.id === from.id || to.caution.some((j) => sore.includes(j))) return false
  const match = swapInfo(from, to)
  if (!match.sameTarget || !match.sameUnit) return false
  // Avoid steering a painful knee back into weighted knee bends solely because
  // a particular exercise lists a different main caution.
  if (sore.includes('膝') && (to.muscle === '股四头' || groupById.get(to.id) === '跨步蹲起')) return false
  if (sore.includes('踝') && (to.muscle === '小腿' || groupById.get(to.id) === '跨步蹲起')) return false
  if (sore.includes('下背') && to.muscle === '竖脊') return false
  if (!match.samePattern && ['前臂', '核心', '小腿', '上背', '竖脊'].includes(from.muscle)) return false
  return true
}
export function substituteItem(item: PlanItem, toId: string | undefined, lib: Library): PlanItem {
  if (!toId || toId === item.exerciseId || !lib.exercise[toId]) return { ...item }
  const a = lib.exercise[item.exerciseId],
    b = lib.exercise[toId]
  const match = swapInfo(a, b)
  const unit = loadGuide(b).unit
  const result = { ...item, exerciseId: toId }
  if (!match.sameUnit) {
    const [minReps, maxReps] = unit === '米' ? [10, 20] : unit === '秒' ? [5, 10] : [6, 10]
    return { ...result, minReps, maxReps, sets: Math.min(2, item.sets), rir: Math.max(3, item.rir) }
  }
  return { ...result, rir: Math.max(2, item.rir) }
}

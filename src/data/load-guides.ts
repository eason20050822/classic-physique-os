import type { Exercise } from '@/types'

const timeBased = new Set([
  'grip-07',
  'grip-08',
  'hip-09',
  'core-07',
  'core-09',
  'core-10',
  'core-11',
  'spine-11',
])
const carries = new Set(['grip-06', 'spine-10'])
const control = new Set(['spine-09', 'core-06', 'core-08', 'hip-07', 'hip-08'])
const noEstimate = new Set([
  'assisted',
  'band',
  'mat',
  'step',
  'ab-wheel',
  'pullup',
  'slider',
  'roman',
  'ghd',
  'chest-dip',
  'reverse-hyper',
])
export function loadGuide(ex: Exercise) {
  const isTime = timeBased.has(ex.id)
  const isDistance = carries.has(ex.id)
  const isAssisted = ex.equipment === 'assisted'
  const single = ex.equipment === 'dumbbell' || ['draise-11', 'curl-09'].includes(ex.id)
  if (ex.id === 'grip-07')
    return {
      loadLabel: '单片重量',
      unit: '秒',
      estimate: false,
      isAssisted: false,
      note: '只记单手捏握的那一片重量。按较弱手能稳定保持的秒数记录，片子下滑前放稳。',
    }
  if (ex.id === 'core-05')
    return {
      loadLabel: '额外负重',
      unit: '次',
      estimate: false,
      isAssisted: false,
      note: '只用健腹轮填 0 公斤。记录膝盖到滚轮的距离和动作次数，不以负重估最大重量。',
    }
  if (['row-09', 'dpress-05'].includes(ex.id))
    return {
      loadLabel: '自由端片重',
      unit: '次',
      estimate: true,
      isAssisted: false,
      note: '只记地雷管自由端的装片总重，不计杆重。固定同一底座、握点和起始角度，只比较相同设置。',
    }
  const loadLabel = isAssisted
    ? '辅助重量'
    : single
      ? '单只重量'
      : ex.kind === '自重'
        ? '额外负重'
        : ex.equipment === 'barbell' || ex.equipment === 'trap'
          ? '含杆总重'
          : '重量'
  const estimate =
    !isTime &&
    !isDistance &&
    !control.has(ex.id) &&
    !noEstimate.has(ex.equipment) &&
    ex.kind !== '自重' &&
    ex.kind !== '弹力带'
  const note = isAssisted
    ? '辅助重量越大通常越容易。记下机器提供的辅助公斤数，跨机器不直接比较。'
    : isTime
      ? '一组记可控保持的秒数。仍能均匀呼吸时结束，不拿持续时间推算最大重量。'
      : isDistance
        ? '按一路平稳走完的米数记录，双手持铃时重量记每一只，换手时保持相同路程。'
        : single
          ? '哑铃按单只公斤数填写。单侧动作两边都完成记一组，次数取较弱侧。'
          : ex.kind === '自重'
            ? '徒手填写 0 公斤。额外负重只填附加部分。动作幅度和支点相同才便于比较。'
            : ex.kind === '弹力带'
              ? '弹力带没有恒定公斤数，可填 0 并在备注中写颜色与初始长度。'
              : ex.kind === '固定器械' || ex.kind === '绳索'
                ? '用同一台机器和同一调档比较。记配重标值或两侧挂片总重，备注器械型号和座位。'
                : '保持记录口径不变。杠铃动作计入杠的自重，不把两侧片重漏掉。'
  return { loadLabel, unit: isTime ? '秒' : isDistance ? '米' : '次', estimate, note, isAssisted }
}
export const jointInstructions = {
  肩: '先降低手臂上举或向后打开的幅度。可试掌心相对、上臂略在身体前方的路线，仍不舒服就跳过。',
  肘: '先取消借力与强行锁死肘部的动作。绳索可让手腕自然转动，仍痛就停止。',
  腕: '握把放在掌根，让拳与前臂大致成一直线。优先考虑能自由旋转的独立握把，不用护腕硬顶疼痛。',
  下背: '先撤掉需要长时间俯身悬空的动作。划船可试胸托，腿部训练在骨盆稳定范围内进行。',
  膝: '先减负荷和屈膝深度，脚掌完整踩稳。膝部仍痛、肿或卡住时停止该项，不强求同肌替换。',
  踝: '先用脚掌能贴稳的平台。缩小需要踝背屈的幅度，疼痛或明显不稳时不要继续负重。',
} as const

// If a horizontal press is appropriate, a lower angle and a shorter pain-free arc
// may be more useful than simply exchanging two similar fixed incline presses.
export const extraCandidates: Record<string, string[]> = {
  'press-01': ['press-11', 'fly-10'],
  'press-02': ['press-11', 'fly-10'],
  'press-03': ['press-11', 'fly-10'],
  'press-04': ['press-11', 'fly-10'],
  'press-08': ['press-11', 'fly-10'],
  'fly-01': ['fly-10', 'press-11'],
  'fly-02': ['fly-10', 'press-11'],
  'fly-03': ['fly-10', 'press-11'],
  'fly-04': ['press-11', 'fly-10'],
  'fly-05': ['press-11', 'fly-10'],
  'fly-06': ['press-11', 'fly-10'],
  'fly-07': ['fly-10', 'press-11'],
  'fly-09': ['fly-10', 'press-11'],
}

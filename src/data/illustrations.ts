import type { Muscle } from '@/types'
// Centres are percentages of the paired 1254 × 1254 educational illustration.
export const atlasPoints: Record<Muscle, { x: number; y: number; label: string; guide: string }> = {
  胸: {
    x: 23,
    y: 22,
    label: '胸大肌',
    guide: '想象上臂向胸前合拢。改变凳面角度能调节上胸与中下部参与的相对比例。',
  },
  背阔: { x: 67, y: 29, label: '背阔肌', guide: '从腋窝向腰侧延伸。手肘向下、向身侧靠拢时感受上臂运动。' },
  上背: {
    x: 73,
    y: 21,
    label: '斜方肌与菱形肌',
    guide: '在胸托划船中让肩胛沿肋骨自然前移再收拢，避免一直死夹。',
  },
  前束: {
    x: 34.7,
    y: 19.5,
    label: '三角肌前束',
    guide: '位于肩前，抬臂和推胸都会用到。推举量多时先评估间接训练量。',
  },
  中束: { x: 16, y: 21, label: '三角肌中束', guide: '覆盖肩的外侧。让肘带着手向侧上方移动，控制回程。' },
  后束: {
    x: 81,
    y: 20,
    label: '三角肌后束',
    guide: '位于肩的后侧。反向飞鸟时让上臂向后打开，别靠大幅挺胸甩动。',
  },
  二头: {
    x: 38.8,
    y: 27,
    label: '肱二头肌与肱肌',
    guide: '在上臂前侧。弯起肘部，改变前臂朝向能改变协同肌参与。',
  },
  三头: {
    x: 84,
    y: 27,
    label: '肱三头肌',
    guide: '在上臂后侧，负责伸肘。肩的角度还会影响跨过肩关节的长头长度。',
  },
  前臂: {
    x: 13.5,
    y: 36,
    label: '腕屈伸与握力肌群',
    guide: '握紧、放开、转动前臂用到的肌群不同。手腕先保持自然再加负荷。',
  },
  股四头: {
    x: 21,
    y: 56,
    label: '股四头肌',
    guide: '在大腿前面，参与伸膝。蹲类和腿屈伸可互补，脚尖方向以无痛和稳定为准。',
  },
  腘绳: {
    x: 79,
    y: 56,
    label: '大腿后群',
    guide: '用腿弯举练屈膝，用罗马尼亚硬拉练伸髋。两类都要保持骨盆可控。',
  },
  臀: {
    x: 69,
    y: 44,
    label: '臀大肌与臀中肌',
    guide: '髋伸和髋外展各有分工。臀推到肋骨与骨盆保持相对稳定时即可。',
  },
  内收: {
    x: 30.5,
    y: 53,
    label: '大腿内收肌群',
    guide: '把大腿向身体中线靠近。用自己能平顺返回的起始开度。',
  },
  小腿: {
    x: 66,
    y: 72,
    label: '腓肠肌与比目鱼肌',
    guide: '站姿与屈膝提踵轮换，膝关节角度会改变腓肠肌的参与条件。',
  },
  核心: {
    x: 28,
    y: 31,
    label: '腹直肌与深层控制',
    guide: '卷腹、抗伸展与腹部控制是不同任务。先找呼吸节奏，再追求保持时间。',
  },
  竖脊: {
    x: 74.5,
    y: 34,
    label: '竖脊肌群',
    guide: '沿脊柱两侧分布。髋铰链中优先稳定躯干，负重时不追求腰部后仰。',
  },
}
// Left boundary and width of each drawing on the full-width stage plate, in pixels.
export const poseFrames = [
  [0, 448],
  [448, 281],
  [729, 451],
  [1180, 331],
  [1511, 503],
] as const
export const plateSize = { width: 2014, height: 781 }
export const activityPicture: Record<Muscle, number> = {
  胸: 0,
  背阔: 1,
  上背: 1,
  前束: 3,
  中束: 3,
  后束: 3,
  二头: 4,
  三头: 4,
  前臂: 4,
  股四头: 2,
  腘绳: 2,
  臀: 2,
  内收: 2,
  小腿: 2,
  核心: 5,
  竖脊: 1,
}

import type { Equipment } from '@/types'
import { clamp, round } from '@/lib/time'

interface Principle {
  label: string
  input: string
  unit: string
  min: number
  max: number
  initial: number
  result: string
  outUnit: string
  simple: string
  limitation: string
  reference: string
}
const torque = 'https://openstax.org/books/college-physics/pages/9-2-the-second-condition-for-equilibrium'
const pulley = 'https://openstax.org/books/college-physics/pages/9-5-simple-machines'
export const mechanisms: Record<Equipment['line'], Principle> = {
  重力垂直: {
    label: '重力与力臂',
    input: '杆臂与竖直线夹角',
    unit: '°',
    min: 0,
    max: 120,
    initial: 65,
    result: '外力矩',
    outUnit: 'N·m',
    simple: '同一只哑铃，越靠近转轴正下方越省力。手离重力线越远，越要用力抵住它。',
    limitation:
      '假定转轴到负重中心 0.35 m，重物静止。外力矩 = 质量 × 9.81 × 0.35 × sin θ。忽略肢段自重和加速度。',
    reference: torque,
  },
  直线导轨: {
    label: '斜轨上的重力分量',
    input: '导轨与地面夹角',
    unit: '°',
    min: 0,
    max: 90,
    initial: 45,
    result: '沿轨道向下的分力',
    outUnit: 'N',
    simple: '推同一台滑车时，导轨越陡，需要克服的滑车重力分量越大。比较片重时要先看轨道和配重。',
    limitation:
      '以纯滑车为例，总质量含滑车本身。沿导轨分力 = 质量 × 9.81 × sin θ。不含摩擦、滑轮配重或人体移动。水平插片式腿推不可这样换算。',
    reference: 'https://openstax.org/books/physics/pages/5-key-equations',
  },
  弧形杠杆: {
    label: '挂片与转轴',
    input: '挂片臂与竖直线夹角',
    unit: '°',
    min: 0,
    max: 150,
    initial: 75,
    result: '挂片对机轴的力矩',
    outUnit: 'N·m',
    simple: '挂片绕轴转，挂片中心与机轴的水平距离在变。接近水平的挂片臂通常更难带动。',
    limitation:
      '只看长度 0.45 m 的单侧挂片臂。机轴力矩 = 质量 × 9.81 × 0.45 × sin θ。把手臂长、配重和连杆另计，不能直接换成手感公斤数。',
    reference: torque,
  },
  滑轮牵引: {
    label: '滑轮出口与拉力线',
    input: '末端绳索与肢段夹角',
    unit: '°',
    min: 0,
    max: 170,
    initial: 90,
    result: '理想状态下的外力矩',
    outUnit: 'N·m',
    simple: '改变滑轮高度或离机器的距离，能改变最难的位置。看最后一段绳子和前臂何时最接近直角。',
    limitation:
      '假设手到肘 0.30 m，单绳张力 = 配重质量 × 9.81 ÷ 理想倍率。外力矩 = 张力 × 0.30 × sin θ。若机身标注的是手柄实际负荷，倍率设 1。实际还受摩擦与走线影响。',
    reference: pulley,
  },
  凸轮传动: {
    label: '凸轮与钢索切线',
    input: '机轴至钢索的垂距',
    unit: 'cm',
    min: 3,
    max: 30,
    initial: 15,
    result: '凸轮上的力矩',
    outUnit: 'N·m',
    simple: '凸轮使钢索与轴之间的距离变化。距离越大，同样的钢索张力会在机轴上产生更大的力矩。',
    limitation:
      '假设钢索静态 1∶1 传力。力矩 = 配重质量 × 9.81 × 垂距（m）。这里的垂距指轴到钢索切线的最短距离，具体轮廓以机型为准。',
    reference: torque,
  },
  人体支撑: {
    label: '支点与重心',
    input: '重心线离支点的水平距离',
    unit: 'cm',
    min: 0,
    max: 60,
    initial: 20,
    result: '相对支点的重力矩',
    outUnit: 'N·m',
    simple: '姿势变化会移动身体重心。保持支点稳定，再用小幅度试出自己能控制的位置。',
    limitation:
      '把运动部分简化为一个质量点。外力矩 = 运动部分质量 × 9.81 × 水平距离（m）。不用于估算关节压力或支架承重限制。',
    reference: torque,
  },
  穿戴辅助: {
    label: '佩戴与受力检查',
    input: '',
    unit: '',
    min: 0,
    max: 0,
    initial: 0,
    result: '',
    outUnit: '',
    simple: '先确认尺寸、接触面、松脱方式与动作幅度。做一次空载试动，出现麻木、疼痛或明显压迫就停止。',
    limitation: '穿戴配件可以改变接触面、支撑或摩擦。没有单一公式能把它们换算成可多举多少公斤。',
    reference:
      'https://openstax.org/books/college-physics-2e/pages/9-6-forces-and-torques-in-muscles-and-joints',
  },
}
export function forceValue(line: Equipment['line'], mass: number, input: number, ratio = 1) {
  const m = mechanisms[line]
  if (!m.outUnit || ![mass, input, ratio].every(Number.isFinite) || mass < 0 || ratio <= 0) return undefined
  const x = clamp(input, m.min, m.max),
    g = mass * 9.81,
    angle = (x * Math.PI) / 180
  const distance = line === '重力垂直' ? 0.35 : line === '弧形杠杆' ? 0.45 : line === '滑轮牵引' ? 0.3 : 1
  const arm = line === '凸轮传动' || line === '人体支撑' ? x / 100 : distance * Math.sin(angle)
  return round((g * arm) / (line === '滑轮牵引' ? ratio : 1), 1)
}

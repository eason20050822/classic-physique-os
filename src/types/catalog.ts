import { z } from './validation'

export const muscles = [
  '胸',
  '背阔',
  '上背',
  '前束',
  '中束',
  '后束',
  '二头',
  '三头',
  '前臂',
  '股四头',
  '腘绳',
  '臀',
  '内收',
  '小腿',
  '核心',
  '竖脊',
] as const
export const joints = ['肩', '肘', '腕', '下背', '膝', '踝'] as const
export const curves = ['伸展位', '中段', '缩短位', '相对均匀', '等长', '随器械变化'] as const
export const kinds = ['自由重量', '固定器械', '绳索', '自重', '弹力带', '辅助配件'] as const
export const levels = ['入门', '进阶', '熟练'] as const
export const dayTypes = ['腿', '推', '拉', '上肢', '肩臂', '全身', '休息'] as const
export const phases = ['增肌', '备赛', '巅峰周', '恢复'] as const
export type Muscle = (typeof muscles)[number]
export type Joint = (typeof joints)[number]
export type Phase = (typeof phases)[number]
export type DayType = (typeof dayTypes)[number]
export const id = z.string().regex(/^[a-z][a-z0-9-]{1,63}$/)
export const label = z.string().trim().min(1).max(90)
const deep = z.string().trim().min(18).max(640)
export const source = z.url({ protocol: /^https$/ })
export const ExerciseSchema = z.strictObject({
  id,
  name: label,
  en: label,
  muscle: z.enum(muscles),
  region: label,
  secondary: z.array(label).min(1),
  kind: z.enum(kinds),
  equipment: id,
  curve: z.enum(curves),
  level: z.enum(levels),
  caution: z.array(z.enum(joints)),
  simple: deep,
  mechanics: deep,
  shape: deep,
  setup: deep,
  motion: deep,
  breathing: label,
  tempo: label,
  errors: z.array(z.tuple([label, z.string().min(6)])).min(2),
  advanced: deep,
  alternatives: z.array(id).min(2).max(6),
  adaptation: deep,
})
export type Exercise = z.infer<typeof ExerciseSchema>
export const categories = [
  '推胸与飞鸟',
  '拉背与划船',
  '深蹲与腿推',
  '腿屈伸与臀',
  '自由重量与支撑',
  '滑轮与握把',
  '护具与配件',
] as const
export const EquipmentSchema = z.strictObject({
  id,
  name: label,
  en: label,
  category: z.enum(categories),
  simple: deep,
  mechanics: deep,
  fit: deep,
  bias: deep,
  modifications: deep,
  safety: deep,
  line: z.enum(['重力垂直', '直线导轨', '弧形杠杆', '滑轮牵引', '凸轮传动', '人体支撑', '穿戴辅助']),
  checks: z.array(label).min(3),
  source: source.optional(),
})
export type Equipment = z.infer<typeof EquipmentSchema>
export const foodGroups = ['肉禽蛋', '水产', '乳品豆类', '谷物', '薯类', '果蔬', '坚果油脂', '补给'] as const
export const FoodSchema = z.strictObject({
  id,
  name: label,
  category: z.enum(foodGroups),
  basis: z.enum(['生重', '干重', '即食']),
  protein: z.number().min(0).max(100),
  carbs: z.number().min(0).max(100),
  fat: z.number().min(0).max(100),
  fiber: z.number().min(0).max(100),
  sodium: z.number().min(0).max(50000),
  potassium: z.number().min(0).max(10000),
  yieldFactor: z.number().min(0.1).max(10),
  portion: z.number().positive().max(1000),
  note: z.string().min(8),
})
export type Food = z.infer<typeof FoodSchema>
export const SupplementSchema = z.strictObject({
  id,
  name: label,
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  simple: deep,
  evidence: deep,
  dose: z.string().min(6),
  timing: z.string().min(6),
  caution: deep,
  source,
})
export type Supplement = z.infer<typeof SupplementSchema>
export const PeriSchema = z.strictObject({
  id,
  window: z.enum(['练前', '练中', '练后']),
  timing: label,
  scenario: label,
  simple: deep,
  science: deep,
  meal: z.string().min(8),
  source,
})
export type Peri = z.infer<typeof PeriSchema>
export const PlanItemSchema = z
  .strictObject({
    exerciseId: id,
    sets: z.int().min(1).max(12),
    minReps: z.int().min(1).max(100),
    maxReps: z.int().min(1).max(100),
    rir: z.number().min(0).max(10),
    rest: z.int().min(10).max(900),
  })
  .refine((v) => v.minReps <= v.maxReps, '次数范围倒置')
export type PlanItem = z.infer<typeof PlanItemSchema>
export const SessionSchema = z
  .strictObject({
    name: label,
    type: z.enum(dayTypes),
    items: z.array(PlanItemSchema).max(25),
  })
  .superRefine((session, c) => {
    if ((session.type === '休息') !== (session.items.length === 0))
      c.addIssue({ code: 'custom', message: '休息日须留空，训练日需有动作' })
    if (new Set(session.items.map((item) => item.exerciseId)).size !== session.items.length)
      c.addIssue({ code: 'custom', message: '同一训练日内动作重复' })
  })
export type Session = z.infer<typeof SessionSchema>
export const ProgramSchema = z.strictObject({
  id,
  name: label,
  description: z.string().min(1).max(480),
  days: z.array(SessionSchema).min(1).max(14),
})
export type Program = z.infer<typeof ProgramSchema>
export const PoseSchema = z.strictObject({
  id,
  name: label,
  en: label,
  simple: deep,
  footing: deep,
  torso: deep,
  arms: deep,
  breath: deep,
  transition: deep,
  errors: z.array(z.tuple([label, z.string().min(6)])).min(2),
  drill: deep,
})
export type Pose = z.infer<typeof PoseSchema>
export const DrillSchema = z.strictObject({
  id,
  name: label,
  days: label,
  simple: deep,
  technique: deep,
  progression: deep,
  safety: deep,
})
export type Drill = z.infer<typeof DrillSchema>
export const StageTaskSchema = z.strictObject({ id, when: label, task: label, detail: deep })
export type StageTask = z.infer<typeof StageTaskSchema>
export const PeakPlanSchema = z.strictObject({
  offset: z.int().min(-7).max(0),
  name: label,
  carbFactor: z.number().min(0.8).max(1.2),
  load: z.number().min(0).max(100),
  cardio: z.int().min(0).max(90),
  training: deep,
  simple: deep,
  science: deep,
  checkpoint: deep,
})
export type PeakPlan = z.infer<typeof PeakPlanSchema>

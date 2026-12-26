import { z } from './validation'
import { id, label, dayTypes, joints, phases, ProgramSchema } from './catalog'

export const isoDate = z.iso
  .date()
  .refine((v) => v >= '1900-01-01' && v <= '2200-12-31', '日期应在 1900 至 2200 年')
const range = (a: number, b: number) => z.number().finite().min(a).max(b)
const count = (n: number) => z.int().min(0).max(n)
const grade = z.int().min(1).max(5)
const weight = range(25, 400)
export const measurements = ['shoulderWidth', 'shoulders', 'chest', 'waist', 'arm', 'thigh', 'calf'] as const
export const MeasurementSchema = z
  .strictObject({
    shoulderWidth: range(15, 100),
    shoulders: range(40, 250),
    chest: range(40, 240),
    waist: range(35, 250),
    arm: range(10, 100),
    thigh: range(20, 160),
    calf: range(10, 110),
  })
  .partial()
export type Measurements = z.infer<typeof MeasurementSchema>
export const SetSchema = z.strictObject({
  id,
  exerciseId: id,
  kg: range(0, 1500),
  reps: z.int().min(1).max(500),
  rir: range(0, 10),
  warmup: z.boolean(),
  rest: count(3600),
  note: z.string().max(180).optional(),
})
export type TrainingSet = z.infer<typeof SetSchema>
export const MealSchema = z.strictObject({
  id,
  meal: z.int().min(1).max(6),
  foodId: id,
  grams: range(0.1, 5000),
  cooked: z.boolean(),
  yieldFactor: range(0.1, 10).optional(),
})
export type Meal = z.infer<typeof MealSchema>
export const MacroSchema = z.strictObject({
  protein: range(0, 1200),
  carbs: range(0, 3000),
  fat: range(0, 1500),
  fiber: range(0, 500),
  sodium: range(0, 100000),
  potassium: range(0, 100000),
})
export type Macros = z.infer<typeof MacroSchema>
export const cardioTypes = ['LISS', '爬坡', '椭圆机', '骑行', '慢跑', '其他'] as const
export const RecoverySchema = z
  .strictObject({
    sleep: range(0, 24),
    quality: grade,
    stress: grade,
    soreness: grade,
    fatigue: grade,
    pain: z.partialRecord(z.enum(joints), count(10)),
    steps: count(150000),
    cardio: z.enum(cardioTypes),
    minutes: count(720),
    trainingMinutes: count(720),
  })
  .partial()
export type Recovery = z.infer<typeof RecoverySchema>
export const HealthSchema = z
  .strictObject({
    sbp: range(40, 300),
    dbp: range(20, 200),
    rhr: range(20, 250),
    glucose: range(0.1, 70),
    totalC: range(0.1, 40),
    ldl: range(0.01, 35),
    hdl: range(0.01, 12),
    tg: range(0.01, 150),
    alt: range(0, 20000),
    ast: range(0, 20000),
    creatinine: range(5, 5000),
    egfr: range(1, 250),
    testosterone: range(0, 300),
    estradiol: range(0, 10000),
    tsh: range(0, 500),
    notes: z.string().max(500),
  })
  .partial()
export type Health = z.infer<typeof HealthSchema>
export const labKeys = [
  'sbp',
  'dbp',
  'rhr',
  'glucose',
  'totalC',
  'ldl',
  'hdl',
  'tg',
  'alt',
  'ast',
  'creatinine',
  'egfr',
  'testosterone',
  'estradiol',
  'tsh',
] as const
export type LabKey = (typeof labKeys)[number]
export const RangeSchema = z
  .strictObject({ low: range(0, 100000).optional(), high: range(0, 100000).optional() })
  .refine((v) => v.low === undefined || v.high === undefined || v.low <= v.high, '参考范围下限不能超过上限')
export const labRangesSchema = z.partialRecord(z.enum(labKeys), RangeSchema)
export type LabRanges = z.infer<typeof labRangesSchema>
export const views = ['正面', '侧面', '背面', '真空腹'] as const
export const PhotoSchema = z
  .string()
  .max(1600000)
  .regex(/^(?:demo-[1-4]-[1-4]|data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/]+={0,2})$/)
  .refine((src) => {
    if (src.startsWith('demo-')) return true
    const start = src.indexOf(',') + 1
    if (!start || (src.length - start) % 4 || src.length - start < 24) return false
    try {
      const head = atob(src.slice(start, start + 16))
      if (src.startsWith('data:image/jpeg;')) return head.startsWith('\xff\xd8\xff')
      if (src.startsWith('data:image/png;')) return head.startsWith('\x89PNG\r\n\x1a\n')
      return head.startsWith('RIFF') && head.slice(8) === 'WEBP'
    } catch {
      return false
    }
  }, '照片格式与内容不一致')
export const CheckInSchema = z.strictObject({
  photos: z.partialRecord(z.enum(views), PhotoSchema),
  fullness: grade,
  dryness: grade,
  separation: grade,
  pump: grade,
  notes: z.string().max(500),
})
export type CheckIn = z.infer<typeof CheckInSchema>
export const PeakLogSchema = z
  .strictObject({
    vascularity: grade,
    fullness: grade,
    retention: grade,
    notes: z.string().max(500),
    carbs: range(0, 2000),
    water: range(0, 20),
    sodium: range(0, 50000),
    potassium: range(0, 50000),
    load: count(100),
    cardio: count(720),
  })
  .partial()
export type PeakLog = z.infer<typeof PeakLogSchema>
export const DaySchema = z
  .strictObject({
    date: isoDate,
    weight: weight.optional(),
    bodyFat: range(2, 75).optional(),
    measurements: MeasurementSchema.optional(),
    dayType: z.enum(dayTypes).optional(),
    sessionIndex: count(13).optional(),
    programId: id.optional(),
    sets: z.array(SetSchema).max(400),
    meals: z.array(MealSchema).max(200),
    menu: z.array(MealSchema).max(200).optional(),
    macros: MacroSchema.optional(),
    mealCount: z.union([z.literal(5), z.literal(6)]).optional(),
    foodComplete: z.boolean().optional(),
    water: range(0, 20).optional(),
    recovery: RecoverySchema.optional(),
    checkIn: CheckInSchema.optional(),
    health: HealthSchema.optional(),
    labRanges: labRangesSchema.optional(),
    peak: PeakLogSchema.optional(),
    completed: z.array(id).max(100).optional(),
    notes: z.string().max(2000).optional(),
    substitutions: z.record(id, id).optional(),
    phase: z.enum(phases).optional(),
  })
  .superRefine((d, c) => {
    if (d.meals.length && d.macros)
      c.addIssue({ code: 'custom', message: '同一天不能同时使用实吃明细与全天汇总' })
    for (const entries of [d.sets, d.meals, d.menu ?? []])
      if (new Set(entries.map((x) => x.id)).size !== entries.length)
        c.addIssue({ code: 'custom', message: '同日记录编号重复' })
  })
export type Day = z.infer<typeof DaySchema>
export const goals = ['增肌', '刷脂', '备赛', '塑形'] as const
export const personSchema = z.strictObject({
  name: label,
  height: range(120, 235),
  weight,
  bodyFat: range(2, 75).optional(),
  fatEstimated: z.boolean(),
  age: z.int().min(18).max(90),
  sex: z.enum(['男', '女']),
  years: range(0, 70),
  frequency: z.int().min(1).max(7),
  activity: range(1.1, 2.3),
  maintenance: range(1200, 9000).optional(),
  goal: z.enum(goals),
  phase: z.enum(phases),
  start: isoDate,
  show: isoDate,
  programId: id,
  league: z.enum(['pro', 'npc']),
  targets: MeasurementSchema.optional(),
})
export type Person = z.infer<typeof personSchema>
export const ProfileSchema = z
  .strictObject({
    version: z.literal(1),
    person: personSchema,
    programs: z.array(ProgramSchema).max(100),
    schedule: z
      .array(z.strictObject({ date: isoDate, programId: id, startIndex: count(13) }))
      .max(2000)
      .optional(),
    days: z.array(DaySchema).max(20000),
    favorites: z.array(id).max(2000),
    equipmentNotes: z.record(id, z.string().max(500)).optional(),
  })
  .superRefine((p, c) => {
    if (p.person.years > p.person.age)
      c.addIssue({ code: 'custom', path: ['person', 'years'], message: '训练年限不能超过年龄' })
    if (p.person.show < p.person.start) c.addIssue({ code: 'custom', message: '比赛日早于起始日' })
    if (new Set(p.days.map((d) => d.date)).size !== p.days.length)
      c.addIssue({ code: 'custom', message: '同一日期有重复记录' })
    if (new Set(p.programs.map((d) => d.id)).size !== p.programs.length)
      c.addIssue({ code: 'custom', message: '计划编号重复' })
  })
export type Profile = z.infer<typeof ProfileSchema>
export const BackupSchema = z.strictObject({
  format: z.literal('forma-backup'),
  version: z.literal(1),
  savedAt: z.iso.datetime(),
  mode: z.enum(['demo', 'private']).optional(),
  profile: ProfileSchema,
})

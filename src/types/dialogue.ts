import { z } from './validation'
import { muscles, phases } from './catalog'

export const Providers = z.enum(['openai', 'gemini'])
export const SummarySchema = z.strictObject({
  phase: z.enum(phases),
  readiness: z.int().min(0).max(100),
  confidence: z.enum(['充足', '有限', '待记录']),
  instruction: z.enum(['pause', 'reduce', 'avoid-pain', 'rest', 'normal']),
  changeInMeanWeightPct: z.number().optional(),
  waistChangeCm: z.number().optional(),
  changeInEstimatedStrengthPct: z.number().optional(),
  changeInRIR: z.number().optional(),
  averageSleepHours: z.number().optional(),
  averageSteps: z.number().optional(),
  nutritionDays: z.int().min(0).max(7),
  nutritionAdherencePct: z.number().min(0).max(100).optional(),
  sets: z
    .array(
      z.strictObject({
        area: z.enum(muscles),
        count: z.int().min(0),
        zone: z.enum(['偏少', '适中', '偏高', '过量']),
      }),
    )
    .max(muscles.length),
})
export const ChatRequestSchema = z
  .strictObject({
    provider: Providers,
    summary: SummarySchema.optional(),
    messages: z
      .array(
        z.strictObject({ role: z.enum(['user', 'assistant']), text: z.string().trim().min(1).max(4000) }),
      )
      .min(1)
      .max(7),
  })
  .refine(
    (b) =>
      b.messages.at(-1)?.role === 'user' &&
      b.messages.every((m, i) => m.role === (i % 2 === 0 ? 'user' : 'assistant')),
    '消息顺序无效',
  )
export const ChatResponseSchema = z.strictObject({ text: z.string().trim().min(1).max(4000) })
export type CoachSummary = z.infer<typeof SummarySchema>
export type ChatRequest = z.infer<typeof ChatRequestSchema>
export type ChatMessage = ChatRequest['messages'][number]
export type Provider = z.infer<typeof Providers>

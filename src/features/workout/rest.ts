import { z } from '@/types/validation'

const TimerSchema = z.strictObject({
  setId: z.string().max(64),
  duration: z.number().positive(),
  deadline: z.number(),
  frozen: z.number().positive().optional(),
})
export type TimerState = z.infer<typeof TimerSchema>

export function recoverTimer(raw: string | null, now: number) {
  if (!raw) return
  try {
    const result = TimerSchema.safeParse(JSON.parse(raw))
    if (!result.success) return
    const timer = result.data
    // An old, completed countdown does not need to greet the user again.
    if (!timer.frozen && timer.deadline < now - 30 * 60_000) return
    return timer
  } catch {
    return
  }
}

export function leftMs(timer: TimerState, now: number) {
  return timer.frozen ?? Math.max(0, timer.deadline - now)
}

export function updateTimer(
  timer: TimerState,
  now: number,
  action: 'extend' | 'pause' | 'resume',
): TimerState {
  const remaining = leftMs(timer, now)
  if (action === 'extend') {
    const extended = remaining + 30_000
    return {
      ...timer,
      duration: remaining ? timer.duration + 30_000 : 30_000,
      deadline: now + extended,
      frozen: timer.frozen ? extended : undefined,
    }
  }
  if (!remaining) return timer
  return { ...timer, deadline: now + remaining, frozen: action === 'pause' ? remaining : undefined }
}

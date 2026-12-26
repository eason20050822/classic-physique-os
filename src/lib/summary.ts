import type { Brain } from '@/types'
import { SummarySchema } from '@/types/dialogue'
import { round } from './time'

const metric = (v: number | undefined, n = 1) => (v === undefined ? undefined : round(v, n))
// Explicit allow-list. Never pass a Profile, Day or notes to an external service.
export function coachSummary(b: Brain) {
  return SummarySchema.parse({
    phase: b.phase,
    readiness: b.readiness,
    confidence: b.confidence,
    instruction: b.pause
      ? 'pause'
      : b.dayType === '休息'
        ? 'rest'
        : b.deload
          ? 'reduce'
          : b.soreJoints.length
            ? 'avoid-pain'
            : 'normal',
    changeInMeanWeightPct: metric(b.rate, 2),
    waistChangeCm: metric(b.waistDelta),
    changeInEstimatedStrengthPct: metric(b.strength),
    changeInRIR: metric(b.rirDelta),
    averageSleepHours: metric(b.sleep),
    averageSteps: metric(b.steps, 0),
    nutritionDays: b.loggedMeals,
    nutritionAdherencePct: metric(b.adherence, 0),
    sets: b.volume.filter((v) => v.sets > 0).map((v) => ({ area: v.muscle, count: v.sets, zone: v.status })),
  })
}

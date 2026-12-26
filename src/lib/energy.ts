import type { Day, Library, Profile } from '@/types'
import { lastWeight } from './time'
import { intakeFor, mealInProgress, targetsFor } from './diet'
import { sessionFor } from './training'
export function energyBalance(profile: Profile, d: Day, lib: Library) {
  const food = intakeFor(d, lib),
    recovery = d.recovery
  if (!food || mealInProgress(d)) return
  const kg = lastWeight(profile, d.date)
  const target = targetsFor(
    profile.person,
    kg,
    sessionFor(profile, d.date, lib).dayType,
    d.phase ?? profile.person.phase,
  )
  // Activity factor already includes habitual exercise. Adjust only the deviations from a typical week.
  const met = { LISS: 3.5, 爬坡: 5.3, 椭圆机: 5, 骑行: 5.8, 慢跑: 7, 其他: 3.5 }[recovery?.cardio ?? 'LISS']
  const training = ((recovery?.trainingMinutes ?? 0) * kg * 2.5) / 60
  const cardio = ((recovery?.minutes ?? 0) * kg * (met - 1)) / 60
  const base = target.tdee
  const typicalTraining = ((profile.person.frequency / 7) * 50 * kg * 2.5) / 60
  const adjustment =
    (recovery?.trainingMinutes === undefined ? 0 : training - typicalTraining) +
    (recovery?.minutes === undefined ? 0 : cardio - (kg * 2.5 * 15) / 60)
  const out = Math.max(target.rmr, Math.round(base + adjustment))
  return {
    date: d.date,
    out,
    intake: food.kcal,
    training: Math.round(training),
    cardio: Math.round(cardio),
    deficit: Math.round(out - food.kcal),
  }
}

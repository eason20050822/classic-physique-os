import { personSchema, ProfileSchema } from '@/types'
import type { Library, Person, Profile } from '@/types'
import { beginnerFocus } from '@/data/seasons'
import { programFor } from './training'
import { targetAt } from './brain'
import { addDays, today, emptyDay } from './time'

export type Starter = Pick<
  Person,
  'name' | 'height' | 'weight' | 'years' | 'frequency' | 'age' | 'sex' | 'goal' | 'bodyFat' | 'fatEstimated'
> &
  Partial<Pick<Person, 'show' | 'league' | 'maintenance' | 'activity'>>
export function startProfile(input: Starter, lib: Library, start = today()) {
  const programId = programFor(input)
  const plan = lib.programs.find((p) => p.id === programId)
  if (!plan) throw new Error('当前训练计划无法加载，请刷新后重试。')
  const planned = plan.days.filter((d) => d.type !== '休息').length
  const activity = input.activity ?? (planned <= 2 ? 1.35 : planned <= 4 ? 1.5 : 1.6)
  const phase = input.goal === '备赛' || input.goal === '刷脂' ? '备赛' : '增肌'
  const person = personSchema.parse({
    ...input,
    name: input.name.trim() || '我的档案',
    goal: input.goal,
    phase,
    start,
    show: input.show || addDays(start, 111),
    league: input.league ?? 'pro',
    programId,
    activity,
  })
  const profile: Profile = ProfileSchema.parse({
    version: 1,
    person,
    programs: [],
    favorites: [],
    days: [{ ...emptyDay(start), weight: input.weight, bodyFat: input.bodyFat }],
  })
  const target = targetAt(profile, start, lib)
  const focus = beginnerFocus(person)
  const why =
    planned < person.frequency
      ? '你每周最多能练 ' +
        person.frequency +
        ' 天。起步先练 ' +
        planned +
        ' 天，剩余时间留给恢复和学习动作。'
      : input.years < 1
        ? '每周练 ' + planned + ' 天，先保持动作稳定，有余力时再加次数。'
        : '按你每周能安排的 ' + planned + ' 天分配训练，先观察两次同动作表现再调重量。'
  return { profile, person, target, focus, plan, planned, why }
}

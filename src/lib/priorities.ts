import type { Advice, Brain, Library, Muscle, Profile } from '@/types'
import { measureLabels, ratioTargets, outlyingTargets } from './physique'
import { diffDays, fmt, round, signed, normalized } from './time'
import { beginnerFocus } from '@/data/seasons'

const precision = (cm: number) => (round(cm) === round(cm, 2) ? 1 : 2)
const measure = (cm: number) => fmt(cm, precision(cm))
const candidates = [
  ['shoulders', '中束', 'draise-03', '让肘带动上臂抬起，保持肩部自然，放下时慢数两秒。'],
  ['chest', '胸', 'press-01', '双脚站稳，哑铃下放到肩前舒服的深度，再沿原路推回。'],
  ['arm', '三头', 'triceps-01', '保持上臂贴近体侧，只让前臂移动，手腕别向后折。'],
  ['thigh', '股四头', 'quad-03', '让膝盖跟着脚尖走，在臀部和腰背仍贴垫时反向推回。'],
  ['calf', '小腿', 'calf-02', '在能控制的最低点停一拍，再通过前脚掌缓慢抬起脚跟。'],
] as const

export function physiquePriorities(profile: Profile, date: string, b: Brain, lib: Library) {
  const targets = ratioTargets(profile.person.height, profile.person.targets)
  const excluded = outlyingTargets(targets)
  const focus = beginnerFocus(profile.person)
  const caution =
    b.deload ||
    b.pause ||
    b.soreJoints.length > 0 ||
    b.phase === '巅峰周' ||
    b.alerts.some((v) => ['fast', 'lab-review', 'stage-review', 'performance'].includes(v.key))
  const history = profile.days
    .filter((d) => d.date <= date && d.measurements)
    .sort((a, b) => b.date.localeCompare(a.date))
  const rows = candidates
    .flatMap(([key, area, id, cue]) => {
      const current = b.measured[key],
        target = targets[key],
        exercise = lib.exercise[id]
      if (current === undefined || !exercise || target <= current || excluded.includes(key)) return []
      const checks = history.filter((v) => v.measurements?.[key] !== undefined)
      const recent = checks[0]
      const prior = recent && checks.find((v) => diffDays(recent.date, v.date) >= 7)
      const delta = prior ? normalized(current - prior.measurements![key]!) : undefined
      const fresh = !!recent && diffDays(date, recent.date) <= 21
      const gap = normalized(target - current)
      const volume = b.volume.find((v) => v.muscle === area)!
      const hasData = !!prior && fresh
      const action = caution
        ? '先处理恢复或赛前安排，暂缓增加训练量。'
        : !hasData
          ? '先在相同时间和姿势复量一次。至少间隔一周，再看差距是否稳定。'
          : volume.sets >= volume.mav
            ? '这周的量已经够多。先保留训练记录，等疲劳降低后再看表现。'
            : '下次练' + area + '时，把' + exercise.name + '放到靠前的位置，不额外加组。' + cue
      const advice: Advice = {
        key: 'focus-' + key,
        title: measureLabels[key] + '与个人参考相差 ' + (gap < 0.01 ? '不足 0.01' : measure(gap)) + ' cm',
        simple: action,
        science:
          '当前 ' +
          measure(current) +
          ' cm，参考 ' +
          measure(target) +
          ' cm。' +
          (prior
            ? '较 ' + prior.date + ' 变化 ' + signed(delta, precision(delta ?? 0)) + ' cm。'
            : '尚无间隔一周的可比记录。') +
          area +
          '近 7 天直接工作组 ' +
          volume.sets +
          ' 组，MAV 上沿参考 ' +
          volume.mav +
          ' 组。围度也受水分、脂肪和测量位置影响，无法靠尺量判断单块肌肉的强弱。',
        tone: caution ? 'gold' : 'blue',
        to: hasData && !caution ? 'programs' : 'physique',
      }
      return [
        {
          key,
          area: area as Muscle,
          current,
          target,
          gap,
          ratio: gap / target,
          delta,
          exercise,
          hasData,
          advice,
        },
      ]
    })
    .sort((a, b) => b.ratio - a.ratio)
  return { rows, focus, targets, excluded }
}

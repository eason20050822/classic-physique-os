import type {
  Advice,
  Brain,
  Day,
  DayType,
  Joint,
  Library,
  Load,
  Person,
  PlanItem,
  Profile,
  TrainingSet,
} from '@/types'
import { loadGuide, extraCandidates } from '@/data/load-guides'
import { muscles } from '@/types'
import { phaseAt } from './stage'
import { swapInfo, substituteItem, eligibleSwap } from './substitution'
import { clamp, diffDays, fmt, getDay, mean, normalized, round } from './time'

export const isWork = (s: TrainingSet) => !s.warmup && s.rir <= 4 && s.reps > 0
export const e1RM = (kg: number, reps: number, rir = 0): number | undefined => {
  if (!Number.isFinite(kg + reps + rir) || kg <= 0 || reps < 1 || reps + rir > 12 || rir < 0) return
  return reps + rir === 1 ? kg : round(kg * (1 + (reps + rir) / 30))
}
export function programFor(person: Pick<Person, 'years' | 'frequency' | 'goal'>) {
  if (person.frequency <= 1) return 'solo'
  if (person.frequency === 2) return 'compact'
  if (person.frequency === 3 || person.years < 0.5) return person.years >= 2 ? 'ppl' : 'full-body'
  if (person.frequency === 4 || person.years < 1) return 'upper-lower'
  if (person.frequency === 5 || person.years < 2) return 'classic'
  return person.goal === '备赛' ? 'classic-six' : 'arnold'
}
export function taperItems(items: PlanItem[], percent: number) {
  const total = items.reduce((n, item) => n + item.sets, 0)
  let budget = Math.floor((total * clamp(percent, 0, 100)) / 100)
  const scaled = items.map((item) => ({ ...item, sets: 0, rir: Math.max(3, item.rir) }))
  for (let n = 0; budget > 0 && n < 12; n++) {
    for (const [i, item] of scaled.entries()) {
      if (!budget) break
      if (item.sets < items[i].sets) {
        item.sets++
        budget--
      }
    }
  }
  return scaled.filter((item) => item.sets > 0)
}
export function sessionFor(profile: Profile, date: string, lib: Library) {
  const day = getDay(profile, date)
  const all = [...profile.programs, ...lib.programs]
  const last = profile.schedule?.findLast((a) => a.date <= date)
  const plan =
    all.find((p) => p.id === (day.programId ?? last?.programId ?? profile.person.programId)) ??
    lib.programs[0]
  const count = plan.days.length
  const distance =
    last && plan.id === last.programId
      ? diffDays(date, last.date) + last.startIndex
      : diffDays(date, profile.person.start)
  const sessionIndex =
    day.sessionIndex !== undefined && day.sessionIndex < count
      ? day.sessionIndex
      : ((distance % count) + count) % count
  const src = plan.days[sessionIndex]
  const session = {
    ...src,
    items: src.items.map((item) => substituteItem(item, day.substitutions?.[item.exerciseId], lib)),
  }
  const stage =
    phaseAt(profile, date) === '巅峰周'
      ? lib.peakPlan.find((p) => p.offset === diffDays(date, profile.person.show))
      : undefined
  if (stage) {
    session.items = taperItems(session.items, stage.load)
    if (!session.items.length) {
      session.name = stage.load === 0 ? stage.name : src.type === '休息' ? src.name : '轻松活动与恢复'
      session.type = '休息'
    }
  }
  const dayType: DayType = stage && !session.items.length ? '休息' : (day.dayType ?? session.type)
  return { plan, session, sessionIndex, dayType }
}
export function weeklyLoads(days: Day[], prior: Day[], lib: Library, person: Person): Load[] {
  const count = (period: Day[], group: string) =>
    period.flatMap((d) => d.sets).filter((s) => isWork(s) && lib.exercise[s.exerciseId]?.muscle === group)
      .length
  return muscles.map((muscle) => {
    const large = ['胸', '背阔', '上背', '股四头', '腘绳', '臀'].includes(muscle)
    const minor = ['前束', '竖脊', '前臂', '内收'].includes(muscle)
    const factor = person.years < 1 ? 0.7 : 1
    const [mev, mav, mrv] = (large ? [6, 14, 20] : minor ? [2, 7, 11] : [4, 11, 16]).map((v) =>
      Math.max(1, Math.round(v * factor)),
    )
    const sets = count(days, muscle)
    return {
      muscle,
      sets,
      previous: count(prior, muscle),
      mev,
      mav,
      mrv,
      status: sets < mev ? '偏少' : sets <= mav ? '适中' : sets < mrv ? '偏高' : '过量',
      tone: sets < mev ? 'blue' : sets <= mav ? 'green' : sets < mrv ? 'gold' : 'red',
    }
  })
}
export function compareStrength(current: Day[], past: Day[], lib?: Library) {
  function best(days: Day[]) {
    const map = new Map<string, { max: number; rir: number }>()
    for (const set of days.flatMap((d) => d.sets).filter(isWork)) {
      const ex = lib?.exercise[set.exerciseId]
      if (ex && !loadGuide(ex).estimate) continue
      const max = e1RM(set.kg, set.reps, set.rir)
      if (max && max > (map.get(set.exerciseId)?.max ?? 0)) map.set(set.exerciseId, { max, rir: set.rir })
    }
    return map
  }
  const a = best(current),
    b = best(past),
    matched = [...a.keys()].filter((k) => b.has(k))
  const strength = mean(matched.map((k) => (a.get(k)!.max / b.get(k)!.max - 1) * 100))
  const rirDelta = mean(matched.map((k) => a.get(k)!.rir - b.get(k)!.rir))
  return {
    strength: strength === undefined ? undefined : normalized(strength),
    rirDelta: rirDelta === undefined ? undefined : normalized(rirDelta),
  }
}
export function safeSwaps(ids: string[], sore: Joint[], lib: Library) {
  const items: Brain['swaps'] = []
  const used = new Set(ids)
  for (const id of new Set(ids)) {
    const from = lib.exercise[id]
    if (!from) continue
    const active = from.caution.filter((j) => sore.includes(j))
    if (!active.length) continue
    const to = [...from.alternatives, ...(extraCandidates[from.id] ?? [])]
      .map((k) => lib.exercise[k])
      .filter((e) => e && !used.has(e.id) && eligibleSwap(from, e, sore))
      .sort(
        (a, b) =>
          Number(swapInfo(from, b).samePattern) - Number(swapInfo(from, a).samePattern) ||
          Number(b.curve === from.curve) - Number(a.curve === from.curve),
      )[0]
    if (to) {
      items.push({ from, to, joints: active })
      used.add(to.id)
    }
  }
  return items
}
export function previousSets(profile: Profile, date: string, id: string) {
  return profile.days
    .filter((d) => d.date < date && d.sets.some((s) => s.exerciseId === id && !s.warmup))
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((d) => ({ date: d.date, sets: d.sets.filter((s) => s.exerciseId === id && !s.warmup) }))
}
export function prescription(
  item: PlanItem,
  profile: Profile,
  date: string,
  lib: Library,
  brain: Brain,
): Advice {
  const ex = lib.exercise[item.exerciseId]
  const [last, previous] = previousSets(profile, date, item.exerciseId)
  const volume = brain.volume.find((m) => m.muscle === ex.muscle)!
  const base = { key: 'rx-' + item.exerciseId, to: 'workout' as const }
  if (brain.pause) {
    const first = brain.alerts[0]
    return {
      ...base,
      to: first?.to ?? 'recovery',
      title: '暂停训练',
      simple: '暂停训练。' + (first?.simple ?? '请先处理今天的身体不适。'),
      science: first?.science ?? '暂停时不提供进阶建议。',
      tone: 'red',
    }
  }
  if (
    brain.phase === '巅峰周' &&
    (brain.deload || brain.soreJoints.length || brain.alerts.some((a) => a.key === 'lab-review'))
  ) {
    return {
      ...base,
      title: '优先休息',
      simple: '今天先休息，核对恢复、关节和健康记录。赛前不追训练量。',
      science: '巅峰周日历表示最多可做的量。疲劳、关节不适和待复查的读数优先于计划。',
      tone: 'gold',
    }
  }
  if (brain.dayType === '休息')
    return {
      ...base,
      title: '按计划休息',
      simple: '今天先休息。如需改成训练日，先切换日程并更新恢复状态。',
      tone: 'blue',
      science: '休息日不触发渐进超负荷。下次训练时重新评估余力和恢复。',
    }
  const hits = brain.soreJoints.filter((j) => ex.caution.includes(j))
  if (hits.length)
    return {
      ...base,
      title: '先避开疼痛',
      simple: hits.join('、') + '有不适，跳过这个动作。平替也要先空载试做，仍痛就停。',
      tone: 'red',
      science: '疼痛反馈优先于重量进度。动作库的关节负荷标签只能辅助筛查，不能判断损伤。',
    }
  const guide = loadGuide(ex)
  const phaseDay =
    brain.phase === '巅峰周' ? lib.peakPlan.find((v) => v.offset === -brain.daysLeft) : undefined
  if (phaseDay) {
    return {
      ...base,
      title: '按赛前日历减量',
      simple:
        '这个动作最多做 ' +
        item.sets +
        (guide.unit === '次'
          ? ' 组，至少留 ' + Math.max(3, item.rir) + ' 次余力，动作变慢就收工。不要冲重量。'
          : ' 组，每组最多 ' + item.minReps + ' ' + guide.unit + '。姿势不稳就提前结束，不追重量或时长。'),
      science: '今天的目标组数已按常规总量的 ' + phaseDay.load + '% 分配。' + phaseDay.training,
      tone: 'gold',
    }
  }
  if (guide.unit !== '次') {
    const hold = guide.unit === '秒'
    const prev = last?.sets[0]?.reps
    const span = prev ? Math.min(prev, item.maxReps) : item.minReps
    const reduced = brain.deload || brain.phase === '巅峰周' || volume.sets >= volume.mrv
    return {
      ...base,
      title: hold ? '稳住姿势' : '走稳每一步',
      tone: reduced ? 'gold' : 'blue',
      simple:
        (reduced ? '今天减少一半组数。' : '') +
        '每组先试 ' +
        Math.max(1, Math.round(reduced ? span * 0.7 : span)) +
        ' ' +
        guide.unit +
        '，' +
        (hold ? '保持呼吸顺畅，有代偿就结束。' : '走不稳或握不牢时，把重量安全放下。'),
      science: guide.note + (prev ? ' 上次首组 ' + prev + guide.unit + '。' : ' 首次从范围下限起步。'),
    }
  }
  if (brain.deload || volume.sets >= volume.mrv || brain.phase === '巅峰周')
    return {
      ...base,
      title: '保留体力',
      simple: '先减到 ' + Math.max(1, Math.floor(item.sets * 0.6)) + ' 组，每组留 3～4 次余力，不加重量。',
      tone: 'gold',
      science:
        ex.muscle +
        '近 7 日 ' +
        volume.sets +
        ' 组，MRV 观察线 ' +
        volume.mrv +
        ' 组。阶段与恢复优先于加量。',
    }
  if (!last)
    return {
      ...base,
      title: '先定起点',
      simple:
        '先空载熟悉动作。挑能稳稳做 ' +
        item.minReps +
        ' 次、做完还留 ' +
        Math.max(2, item.rir) +
        ' 次余力的重量。',
      tone: 'blue',
      science:
        '没有更早的正式组。目标 ' +
        item.minReps +
        '～' +
        item.maxReps +
        ' 次，首次以技术稳定、无痛活动范围为准。',
    }
  const top = (sets: TrainingSet[]) =>
    [...sets].sort((a, b) => (guide.isAssisted ? a.kg - b.kg : b.kg - a.kg) || b.reps - a.reps)[0]
  const t = top(last.sets),
    p = previous && top(previous.sets)
  const decline = p && (guide.isAssisted ? p.kg <= t.kg : p.kg >= t.kg) && p.reps > t.reps && t.rir <= p.rir
  // A heavy first set cannot hide failed back-off sets or prove that the full
  // workload was completed at that load. Check every non-warmup set.
  const hard = last.sets.some((s) => s.rir < Math.max(item.rir, 1) || s.reps < item.minReps)
  const sameLoad = last.sets.every((s) => s.kg === t.kg)
  const enoughSets = last.sets.length >= item.sets
  const hold =
    brain.alerts.some((a) => ['lab-review', 'fast'].includes(a.key)) ||
    brain.soreJoints.length > 0 ||
    volume.sets > volume.mav ||
    brain.readiness < 70 ||
    brain.confidence === '待记录' ||
    (brain.strength ?? 0) < -5 ||
    (brain.rirDelta ?? 0) < -1
  const ready =
    !hard &&
    !hold &&
    sameLoad &&
    enoughSets &&
    !decline &&
    last.sets.every((s) => s.reps >= item.maxReps && s.rir >= Math.max(item.rir, 1)) &&
    brain.confidence === '充足'
  const step = clamp(Math.floor(t.kg * 0.04 * 4) / 4, 0.25, 2.5)
  const canLoad =
    guide.estimate &&
    t.kg >= 5 &&
    t.kg + step <= 1500 &&
    ex.kind !== '自重' &&
    !['assisted', 'band'].includes(ex.equipment)
  const science =
    '上次 ' +
    last.date +
    ' 顶组 ' +
    t.kg +
    ' kg × ' +
    t.reps +
    '，RIR ' +
    t.rir +
    '。' +
    (p ? '再前一次 ' + p.kg + ' kg × ' + p.reps + '。' : '') +
    ex.muscle +
    '近 7 日 ' +
    volume.sets +
    ' 组，MAV 上沿约 ' +
    volume.mav +
    ' 组。' +
    (hold
      ? '战备 ' +
        brain.readiness +
        ' 分，恢复记录' +
        brain.confidence +
        '。近期力量、周容量与健康提示优先于本次进阶。'
      : ready
        ? '所有正式组在同一负荷达到次数上限，仍留有余力。'
        : hard
          ? '至少一组未达到次数下限或目标余力。'
          : !sameLoad
            ? '前后组重量不同，先在一致条件下完成计划组数，不以顶组推算整节进阶。'
            : !enoughSets
              ? '上次正式组数不足，暂不提高负荷。'
              : '先满足目标次数和余力，再尝试进阶。')
  if (hold)
    return {
      ...base,
      title: '本次不加量',
      tone: 'gold',
      science,
      simple:
        brain.confidence === '待记录'
          ? '先记睡眠、疲劳和哪里不舒服。今天不追重量和次数。'
          : '先核对今日提醒。状态允许时用轻松的重量做稳动作，至少留 3 次余力，不加组或追次数。',
    }
  return {
    ...base,
    title:
      hard || decline
        ? '稳住动作'
        : ready && (!guide.isAssisted || t.kg > 0) && t.kg + step <= 1500
          ? '尝试进阶'
          : '累积次数',
    tone: hard || decline ? 'gold' : 'green',
    science,
    simple:
      hard || decline
        ? '这次先别加量。用能完成 ' +
          item.minReps +
          ' 次且还留 ' +
          Math.max(1, item.rir) +
          (guide.isAssisted
            ? ' 次余力的设置，必要时增加辅助重量，让动作更轻松。'
            : ' 次余力的负荷，必要时适当减轻。')
        : ready && canLoad
          ? '热身顺利时试 ' + fmt(t.kg + step, 2) + ' kg。没有合适小片就保持 ' + t.kg + ' kg，继续做稳。'
          : ready
            ? guide.isAssisted
              ? t.kg > 0
                ? '动作稳定时，小幅减少辅助，回到次数范围下沿。'
                : '已经是 0 公斤辅助。保持自重，先把每一组的幅度做稳。'
              : t.kg + step > 1500
                ? '保持原负荷，先核对重量单位和器械记录。'
                : '先试多做 1 次，保持完整幅度。'
            : !sameLoad || !enoughSets
              ? '先选能稳稳做完 ' +
                item.sets +
                ' 组的同一档' +
                (guide.isAssisted ? '辅助重量' : '重量') +
                '。完成目标组数后再判断是否进阶。'
              : '保持原负荷，' +
                (t.reps < item.maxReps ? '试着多做 1 次，' : '把每一组都做稳，') +
                '动作开始变形就收手。',
  }
}

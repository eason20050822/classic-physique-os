import { addDays, fmt, signed } from '@/lib/time'
import type { Brain, Day, Mode } from '@/types'
import { readiness, valueLabel } from './review'
import type { Review } from './review'

export function exportText(r: Review, b: Brain, day: Day, mode: Mode) {
  const score = readiness(b)
  const count = (start: number, end: number) =>
    r.series
      .map(
        (m) => m.name + ' ' + r.points.slice(start, end).filter((p) => p[m.key] !== undefined).length + '/7',
      )
      .join('，')
  const full = r.missingMeals ? '，另有 ' + r.missingMeals + ' 天未记完' : ''
  return [
    'FORMA · 教练周报  /  ' + (mode === 'demo' ? '模拟档案' : '个人档案'),
    '近 7 天  ' + r.start + ' 至 ' + r.end,
    '前 7 天  ' + addDays(r.start, -7) + ' 至 ' + r.previousEnd,
    b.phase + (r.before ? ' · 计划尚未开始' : ' · 第 ' + b.week + ' 周') + '  /  截至 ' + r.end,
    '',
    '当日战备  ' + (score === undefined ? '—' : score + '/100') + '  ·  恢复资料' + b.confidence,
    ...(b.pause ? ['暂停训练，优先处理以下提醒。'] : []),
    ...r.priority.map((a) => a.title + '  ' + a.simple),
    ...r.swaps.map(
      ({ from, to, joints }) =>
        '当日替换建议  ' + from.name + ' → ' + to.name + '  ·  避开' + joints.join('、'),
    ),
    ...(r.swaps.length ? ['先空载试做，仍痛就停。'] : []),
    ...(!b.pause && !r.before && b.dayType !== '休息' && r.skip.length
      ? ['暂无合适替换，先跳过' + r.skip.map((ex) => ex.name).join('、') + '。']
      : []),
    ...r.replaced.map(({ from, to }) => '已替换  ' + from.name + ' → ' + to.name),
    ...(score !== undefined && b.reasons.length
      ? ['战备扣分  ' + b.reasons.join('，') + '。信息不足、减载或暂停可进一步限制评分。']
      : []),
    '',
    '记录覆盖  ·  天数',
    '近 7 天  ' + count(7, 14),
    '前 7 天  ' + count(0, 7),
    '— 表示无可用记录或暂不可比。饮食只统计完整日，关节记录可能只填部分部位。',
    '',
    '变化对照  ·  前 7 天 → 近 7 天',
    ...r.series.map(
      (m) =>
        m.label +
        '  ' +
        valueLabel(m.prior, m.unit, m.digits) +
        ' → ' +
        valueLabel(m.current, m.unit, m.digits),
    ),
    '周均体重变化 ' +
      valueLabel(b.rate, '%', 2, true) +
      '，近 7 天斜率 ' +
      valueLabel(b.slope, 'kg/天', 3, true),
    '近 14 天腰围首末变化 ' +
      valueLabel(b.waistDelta, 'cm', 1, true) +
      (r.waistSpan ? '（' + r.waistSpan + '）' : ''),
    '力量估算变化 ' +
      valueLabel(b.strength, '%', 2, true) +
      '，对应组 RIR 变化 ' +
      signed(b.rirDelta) +
      '，可比动作 ' +
      r.matches.length +
      ' 个',
    '饮食达标率 ' +
      valueLabel(b.adherence, '%', 0) +
      (b.loggedMeals ? '（' + b.adherentDays + '/' + b.loggedMeals + ' 个完整日）' : '') +
      full,
    '达标口径为当日热量在目标 ±10% 内，且蛋白质达到目标的 90%。',
    '日均蛋白质 ' +
      valueLabel(r.protein, 'g', 0) +
      '，估计日均热量缺口 ' +
      valueLabel(r.meanDeficit, 'kcal', 0, true),
    '有氧合计 ' +
      valueLabel(r.cardioDays ? r.cardio : undefined, '分钟', 0) +
      '（记录 ' +
      r.cardioDays +
      ' 天），平均疲劳 ' +
      (r.fatigueDays ? fmt(r.fatigue) + '/5' : '—') +
      '（记录 ' +
      r.fatigueDays +
      ' 天）',
    '近 7 天关节不适最高分（满分 10）  ' +
      r.jointScores.map((j) => j.joint + ' ' + (j.highest ?? '—')).join('，'),
    '',
    '直接工作组  ·  前 7 天 → 近 7 天  /  不计热身及 RIR > 4 的组',
    ...b.volume.map(
      (v) =>
        v.muscle +
        '  ' +
        (r.wasLogged ? v.previous : '—') +
        ' → ' +
        (r.logged ? v.sets : '—') +
        (r.logged ? '  ·  ' + v.status : ''),
    ),
    '',
    '教练建议与依据',
    ...r.priority.map((a) => a.title + '  ' + a.science),
    ...r.follow.map((a) => a.title + '  ' + a.simple + '\n  ' + a.science),
    '',
    '下周行动  ·  已勾选 ' + r.done + '/' + r.tasks.length,
    ...r.tasks.map((t) => (day.completed?.includes(t.id) ? '[x] ' : '[ ] ') + t.task),
  ].join('\n')
}

import { Activity, ChevronRight, Dumbbell, Ruler, ScanLine, Utensils } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { measureLabels } from '@/lib/physique'
import { fmt, signed } from '@/lib/time'
import { navigate, useApp } from '@/state'
import { measurements } from '@/types'
import type { Route } from '@/types'
import { Card, Gloss, Insight, Science, Term, Title } from '@/ui'
import { shortDate, valueLabel } from './review'
import type { Review } from './review'
import s from './evidence.module.css'

type Section = {
  name: string
  icon: LucideIcon
  to: Route
  rows: [string, string][]
  note: string
}

function Methods({ r }: { r: Review }) {
  const { brain, lib, mode } = useApp()
  const readings = measurements.flatMap((key) => {
    const days = brain.days14.filter((d) => d.measurements?.[key] !== undefined)
    const last = days.at(-1)
    return last
      ? [measureLabels[key] + ' ' + fmt(last.measurements?.[key]) + ' cm（' + shortDate(last.date) + '）']
      : []
  })
  return (
    <Science label="指标口径与记录明细">
      <div className={s.methods}>
        <div>
          <h3>形体测量</h3>
          <p>
            晨重斜率用近 7 天至少 3 次晨重按实际日期拟合。周均变化要求两周各至少 4 次。腰围取近 14
            天首末两次，间隔至少 5 天。
          </p>
          <p>
            {readings.length ? '近 14 天末次记录为' + readings.join('、') + '。' : r.priorities.focus.verify}
          </p>
          {mode === 'demo' && <p>体验档案的围度包含模拟值。</p>}
        </div>
        <div>
          <h3>训练表现</h3>
          <p>
            每个动作分别取两周最佳 <Term>e1RM</Term>，平均各动作的相对变化。余力变化取对应工作组的{' '}
            <Term>RIR</Term> 差值均值。动作、器械与幅度一致时更可比。
          </p>
          <p>
            {r.matches.length
              ? '本次对比包括' + r.matches.map((id) => lib.exercise[id].name).join('、') + '。'
              : '还没有两周都能估算的同一动作。'}
          </p>
        </div>
        <div>
          <h3>摄入与消耗</h3>
          <p>按各自日期的目标衡量。热量在目标 ±10% 内，且蛋白质达到目标的 90%，才计入符合目标的天数。</p>
          <p>日均热量缺口是估计消耗减去实际记录的摄入，负值表示估算有盈余。只计完整饮食日。</p>
        </div>
        <div>
          <h3>恢复与关节</h3>
          <p>
            近 7 天有 {r.fatigueDays} 天记录疲劳，{r.cardioDays}{' '}
            天记录有氧时长。疲劳、关节分数越高，不适越明显。只统计有记录的部位。
          </p>
          <p>
            关节不适按 10 分制。以下依次为当天分数、近 7 天最高分与记录天数。
            {r.jointScores
              .map(
                (j) =>
                  j.joint + ' ' + (j.current ?? '—') + ' / ' + (j.highest ?? '—') + '（' + j.count + ' 天）',
              )
              .join('、')}
            。
          </p>
        </div>
      </div>
    </Science>
  )
}

export function Evidence({ r }: { r: Review }) {
  const { brain: b } = useApp()
  const sections: Section[] = [
    {
      name: '体型变化',
      icon: Ruler,
      to: 'physique',
      rows: [
        ['周均重变化', valueLabel(b.rate, '%', 2, true)],
        ['晨重斜率', valueLabel(b.slope, 'kg/天', 3, true)],
        ['腰围变化', valueLabel(b.waistDelta, 'cm', 1, true)],
        ['形体打卡', r.checkinDays ? r.checkinDays + ' 次' : '—'],
      ],
      note: r.waistSpan ? '腰围对比 ' + r.waistSpan : '腰围还缺相隔 5 天的两次测量',
    },
    {
      name: '训练表现',
      icon: Dumbbell,
      to: b.pause ? 'recovery' : 'workout',
      rows: [
        ['可比力量', valueLabel(b.strength, '%', 2, true)],
        ['余力变化', b.rirDelta === undefined ? '—' : signed(b.rirDelta) + ' 次'],
        ['有效训练日', r.logged ? r.trainingDays + ' 天' : '—'],
        ['前周工作组', r.wasLogged ? r.lastSets + ' 组' : '—'],
      ],
      note: r.matches.length ? '两周可比动作 ' + r.matches.length + ' 个' : '还没有两周可比的动作',
    },
    {
      name: '饮食执行',
      icon: Utensils,
      to: 'nutrition',
      rows: [
        ['日均热量', valueLabel(r.kcal, 'kcal', 0)],
        ['日均蛋白质', valueLabel(r.protein, 'g', 0)],
        ['日均缺口估计', valueLabel(r.meanDeficit, 'kcal', 0, true)],
        ['符合目标', b.loggedMeals ? b.adherentDays + ' / ' + b.loggedMeals + ' 天' : '—'],
      ],
      note: r.missingMeals ? '另有 ' + r.missingMeals + ' 天饮食未记完' : '按完整日核对热量和蛋白质',
    },
    {
      name: '恢复与活动',
      icon: Activity,
      to: 'recovery',
      rows: [
        ['平均疲劳', r.fatigue === undefined ? '—' : fmt(r.fatigue) + ' / 5'],
        ['关节不适最高', r.maxPain === undefined ? '—' : r.maxPain + ' / 10'],
        ['日均步数', valueLabel(b.steps, '步', 0)],
        ['累计有氧', valueLabel(r.cardioDays ? r.cardio : undefined, '分钟', 0)],
      ],
      note: '疲劳记录 ' + r.fatigueDays + ' 天 · 有氧记录 ' + r.cardioDays + ' 天',
    },
  ]
  return (
    <div className={'stack ' + s.evidence}>
      <Card>
        <Title icon={<ScanLine size={20} />} sub="近 7 天的记录与变化，腰围回看 14 天。">
          诊断依据
        </Title>
        <div className={s.sections}>
          {sections.map(({ icon: Icon, name, rows, note, to }) => (
            <div key={name}>
              <h3>
                <button
                  type="button"
                  onClick={() => navigate(to)}
                  aria-label={b.pause && name === '训练表现' ? '训练暂停，查看恢复记录' : name + '，查看详情'}
                >
                  <Icon size={17} />
                  {name}
                  <ChevronRight size={16} />
                </button>
              </h3>
              <dl>
                {rows.map(([label, v]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="meta">{note}</p>
            </div>
          ))}
        </div>
        <Methods r={r} />
      </Card>
      {r.follow.length > 0 && (
        <div className={s.feedback} aria-label="教练建议">
          {r.follow.map((a) => (
            <Insight key={a.key} advice={a} link={!!a.to && a.to !== 'coach'} />
          ))}
        </div>
      )}
      {!r.follow.length && !r.logged && !b.pause && (
        <p className="meta">
          <Gloss>{r.priorities.focus.verify}</Gloss>
        </p>
      )}
    </div>
  )
}

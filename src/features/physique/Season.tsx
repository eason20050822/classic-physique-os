import { useState } from 'react'
import {
  CalendarDays,
  CalendarRange,
  Check,
  ChevronDown,
  MoveUpRight,
  Pencil,
  Save,
  Scale,
} from 'lucide-react'
import { seasons } from '@/data/seasons'
import { limits, weightCap } from '@/lib/physique'
import { diffDays, fmt } from '@/lib/time'
import { editProfile, navigate, notify, setPhase, useApp } from '@/state'
import { openCalendar } from '@/state/overlays'
import { isoDate, personSchema, phases } from '@/types'
import type { Person } from '@/types'
import { Button, Card, Field, Gloss, Modal, Num, Science, Segments, Title } from '@/ui'
import { bandName, heightBand, readout } from './readings'
import type { Sample } from './readings'
import { Basis, Sources } from './Sources'
import s from './season.module.css'
import common from './physique.module.css'

const leagues = { pro: 'IFBB Pro', npc: 'NPC Worldwide' }
const leagueList = ['pro', 'npc'] as const

function WeightLimits({
  height,
  league,
  select,
}: {
  height: number
  league: Person['league']
  select: (v: Person['league']) => void
}) {
  return (
    <div className={s.limits} role="group" aria-label="男子古典赛制">
      {leagueList.map((key) => (
        <button type="button" key={key} aria-pressed={key === league} onClick={() => select(key)}>
          <span>
            {leagues[key]}
            {league === key && <Check size={15} />}
          </span>
          <span>
            <b className="figure">{fmt(weightCap(height, key))}</b> kg
          </span>
        </button>
      ))}
    </div>
  )
}

function HeightEditor({ close }: { close: () => void }) {
  const {
    profile: { person },
  } = useApp()
  const [height, setHeight] = useState<number | undefined>(person.height)
  const [league, setLeague] = useState(person.league)
  const [error, setError] = useState('')
  const valid = personSchema.shape.height.safeParse(height)
  const dirty = height !== person.height || league !== person.league
  const discard = () => {
    if (!dirty || window.confirm('放弃修改身高与赛制？')) close()
  }
  function save() {
    if (!valid.success) return setError('请填写 120～235 cm 的净身高。')
    if (
      !editProfile((p) => {
        p.person.height = valid.data
        p.person.league = league
      })
    )
      return setError('未能保存，请检查身高范围与档案状态。')
    close()
    notify('已更新净身高和赛制 · ' + leagues[league])
  }
  return (
    <Modal open title="身高与赛制" onClose={discard}>
      <form
        className={common.editor}
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <Num
          label="净身高"
          unit="cm"
          value={height}
          onChange={(n) => {
            setHeight(n)
            setError('')
          }}
          min={120}
          max={235}
          required
          onInvalid={() => setError('请填写 120～235 cm 的净身高。')}
        />
        <p className="meta">请填脱鞋实测值。保存后会同步档案身高，并重算默认围度目标与能量估算。</p>
        {valid.success && (
          <>
            <strong>净高分档 {heightBand(valid.data)} cm</strong>
            <WeightLimits height={valid.data} league={league} select={setLeague} />
          </>
        )}
        <details className={s.classes}>
          <summary>
            查看全部 {limits.pro.length} 档 <ChevronDown size={16} />
          </summary>
          <table>
            <thead>
              <tr>
                <th>净高 cm</th>
                <th>IFBB Pro kg</th>
                <th>NPC kg</th>
              </tr>
            </thead>
            <tbody>
              {limits.pro.map((limit, i) => (
                <tr
                  key={limit}
                  className={valid.success && heightBand(valid.data) === bandName(i) ? s.current : ''}
                >
                  <td>{bandName(i)}</td>
                  <td>{fmt(limit)}</td>
                  <td>{fmt(limits.npc[i])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <Sources topic="rules" />
        {error && (
          <p className="negative" role="alert">
            {error}
          </p>
        )}
        <div className={common.formActions}>
          <Button onClick={discard}>取消</Button>
          <Button type="submit" variant="gold" disabled={!dirty}>
            <Save />
            保存设置
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function gapMessage(value: number, limit: number) {
  const diff = value - limit
  if (diff === 0) return '与上限相同'
  const amount = Math.abs(diff) < 0.01 ? '不足 0.01' : readout(Math.abs(diff))
  return (diff > 0 ? '高于上限 ' : '低于上限 ') + amount + ' kg'
}

export function Competition({ last }: { last?: Sample }) {
  const {
    profile: { person },
  } = useApp()
  const [edit, setEdit] = useState(false)
  const { league, height } = person
  const cap = weightCap(height, league)
  const changeLeague = (value: Person['league']) => {
    if (
      value !== league &&
      editProfile((p) => {
        p.person.league = value
      })
    )
      notify('限重已切换到 ' + leagues[value])
  }
  return (
    <Card className={s.card}>
      <Title
        icon={<Scale size={20} />}
        action={
          <Button className="small" onClick={() => setEdit(true)}>
            <Pencil />
            身高与赛制
          </Button>
        }
      >
        男子古典限重
      </Title>
      <div className={s.heights}>
        <span>
          净身高 <b>{height} cm</b>
        </span>
        <span>分档 {heightBand(height)} cm</span>
      </div>
      <WeightLimits height={height} league={league} select={changeLeague} />
      {person.sex === '女' ? (
        <p className={s.eligibility}>
          男子古典限重不适用于女子项目。请查对应组别的赛事规则，围度与比例可继续记录。
        </p>
      ) : (
        <>
          <div className={s.distance} aria-live="polite">
            {last && cap !== undefined ? (
              <>
                <span>
                  {last.date} 晨重 {readout(last.value)} kg
                </span>
                <strong className={last.value > cap ? 'negative' : 'gold'}>
                  {gapMessage(last.value, cap)}
                </strong>
              </>
            ) : (
              <span>记下晨重后可对照所选赛制的上限。</span>
            )}
          </div>
          <p className={s.eligibility}>
            仅用来核对男子古典参赛资格，无需追到上限。以赛会现场测量及通知为准。
          </p>
        </>
      )}
      <Sources topic="rules" />
      <Basis topic="rules" label="净高分档依据" />
      {edit && <HeightEditor close={() => setEdit(false)} />}
    </Card>
  )
}

export function countdown(daysLeft: number, contest: boolean) {
  const label = contest ? '比赛' : '参考日'
  if (daysLeft === 0) return contest ? '比赛日' : '参考日当天'
  return daysLeft > 0 ? '距' + label + ' ' + daysLeft + ' 天' : label + '已过 ' + -daysLeft + ' 天'
}

function DateEditor({ close }: { close: () => void }) {
  const {
    profile: { person },
    date,
  } = useApp()
  const [show, setShow] = useState(person.show)
  const [error, setError] = useState('')
  const dirty = show !== person.show
  const valid = isoDate.safeParse(show).success && show >= person.start
  function discard() {
    if (!dirty || window.confirm('放弃这次日期修改？')) close()
  }
  function save() {
    if (!valid) return setError('请填写起始日到 2200 年之间的日期。')
    if (
      !editProfile((p) => {
        p.person.show = show
      })
    )
      return setError('未能保存，请核对日期和档案状态。')
    close()
    notify('已更新比赛参考日 · ' + show)
  }
  return (
    <Modal open title="修改比赛日" onClose={discard}>
      <form
        className={common.editor}
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <Field label="比赛日" hint={'日期不能早于建档起始日 ' + person.start + '。'}>
          <input
            type="date"
            value={show}
            required
            min={person.start}
            max="2200-12-31"
            onChange={(e) => {
              setShow(e.target.value)
              setError('')
            }}
            onInvalid={() => setError('请填写起始日到 2200 年之间的日期。')}
          />
        </Field>
        {valid && (
          <strong className="gold">
            从 {date} 算起，{countdown(diffDays(show, date), person.goal === '备赛')}
          </strong>
        )}
        <p>
          {person.goal === '备赛'
            ? '备赛或巅峰周阶段会按新日期更新赛程。手动指定过阶段的日期仍以当日记录为准。'
            : '当前目标为' + person.goal + '，该日期只作赛程参考，不会自动切换到巅峰周。'}
        </p>
        <p className="meta">改期会移动巅峰周日历。原有测量与打卡仍保留在记录当天。</p>
        {error && (
          <p className="negative" role="alert">
            {error}
          </p>
        )}
        <div className={common.formActions}>
          <Button onClick={discard}>取消</Button>
          <Button type="submit" disabled={!dirty} variant="gold">
            <Save />
            保存日期
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function Season() {
  const {
    brain,
    date,
    profile: { person },
  } = useApp()
  const [editDate, setEditDate] = useState(false)
  const guide = seasons[brain.phase]
  const contest = person.goal === '备赛'
  const caution = brain.pause || brain.alerts.some((a) => a.key === 'fast' || a.key === 'protect')
  const week = date < person.start ? '尚未开始' : '第 ' + brain.week + ' 周'
  const dayLabel = countdown(brain.daysLeft, contest)
  return (
    <Card className={s.card}>
      <Title
        icon={<CalendarRange size={20} />}
        action={
          <Button className="small" onClick={() => setEditDate(true)}>
            <Pencil />
            修改比赛日
          </Button>
        }
      >
        训练阶段
      </Title>
      <div className={s.schedule}>
        <div>
          <h3>{dayLabel}</h3>
          <p className="meta">
            {person.show} · {week} · {person.goal}目标
          </p>
        </div>
        <Button variant="outline" className="small" onClick={openCalendar}>
          <CalendarDays />
          日历
        </Button>
      </div>
      <Segments
        label="切换训练阶段"
        items={phases.map((value) => ({ value, label: value }))}
        value={brain.phase}
        onChange={(value) => {
          if (value !== brain.phase && setPhase(value)) notify(date + ' 起切换到' + value + '阶段')
        }}
      />
      <div className={s.phase} aria-live="polite">
        <h3>{guide.priority}</h3>
        <p>
          <Gloss>{caution ? '请先处理当前提醒，按恢复情况复核本阶段安排。' : guide.simple}</Gloss>
        </p>
      </div>
      <p className="meta">从 {date} 起切换，训练与饮食目标会联动。已有单独阶段记录的日期优先。</p>
      <Science label="阶段依据与复查要点">
        <p>
          <Gloss>{guide.science}</Gloss>
        </p>
        <ul className={s.guideList}>
          {guide.markers.map((v) => (
            <li key={v}>
              <Gloss>{v}</Gloss>
            </li>
          ))}
        </ul>
        <p>
          <Gloss>{guide.avoid}</Gloss>
        </p>
        {brain.phase === '备赛' && <Sources topic="weight" />}
      </Science>
      {brain.phase === '巅峰周' && (
        <Button className={s.peak} variant="outline" onClick={() => navigate('peak')}>
          打开巅峰周日历 <MoveUpRight />
        </Button>
      )}
      {editDate && <DateEditor close={() => setEditDate(false)} />}
    </Card>
  )
}

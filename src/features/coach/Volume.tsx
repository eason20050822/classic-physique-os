import { useState } from 'react'
import { ChartNoAxesColumn, ChevronRight } from 'lucide-react'
import { isWork } from '@/lib/training'
import { signed } from '@/lib/time'
import { useApp } from '@/state'
import type { Day, Load, Muscle } from '@/types'
import { Card, Modal, Science, Term, Title } from '@/ui'
import { Related } from './Actions'
import { weekSpan } from './review'
import type { Review } from './review'
import s from './volume.module.css'

function MuscleDetail({ load, r }: { load: Load; r: Review }) {
  const { brain: b, lib } = useApp()
  const count = (days: Day[]) => {
    const totals = new Map<string, number>()
    for (const day of days) {
      for (const set of day.sets) {
        const ex = lib.exercise[set.exerciseId]
        if (isWork(set) && ex?.muscle === load.muscle) totals.set(ex.id, (totals.get(ex.id) ?? 0) + 1)
      }
    }
    return totals
  }
  const prior = count(b.days14.filter((d) => d.date < r.start))
  const current = count(b.days7)
  const ids = [...new Set([...current.keys(), ...prior.keys()])]
  return (
    <div className="stack">
      <div className={s.history}>
        <div>
          <span>前 7 天</span>
          <span>{weekSpan(r.previousEnd)}</span>
          <b>{r.wasLogged ? load.previous + ' 组' : '—'}</b>
        </div>
        <div>
          <span>近 7 天</span>
          <span>{weekSpan(r.end)}</span>
          <b>{r.logged ? load.sets + ' 组' : '—'}</b>
        </div>
      </div>
      <div className={s.reference}>
        <div>
          <Term>MEV</Term> 起点<b>{load.mev} 组</b>
        </div>
        <div>
          <Term>MAV</Term> 上沿<b>{load.mav} 组</b>
        </div>
        <div>
          <Term>MRV</Term> 观察线<b>{load.mrv} 组</b>
        </div>
      </div>
      {ids.length ? (
        <div className={s.history}>
          <div className="meta">
            <span>直接工作组</span>
            <span>前 7 天</span>
            <span>近 7 天</span>
          </div>
          {ids.map((id) => (
            <div key={id}>
              <span>{lib.exercise[id].name}</span>
              <span>{r.wasLogged ? (prior.get(id) ?? 0) : '—'}</span>
              <span>{r.logged ? (current.get(id) ?? 0) : '—'}</span>
            </div>
          ))}
        </div>
      ) : (
        <p>这两周没有记录该肌群的直接工作组。</p>
      )}
      <p className="meta">
        {b.pause
          ? '今天先暂停训练，处理当前提醒。'
          : '只统计已经记录的组。请结合恢复情况看参考范围，不必追求组数上限。'}
      </p>
      <Related to={b.pause ? 'recovery' : 'workout'} main />
    </div>
  )
}

export function Volume({ r }: { r: Review }) {
  const { brain: b } = useApp()
  const [chosen, pick] = useState<Muscle>()
  const load = b.volume.find((v) => v.muscle === chosen)
  const scale = Math.max(1, ...b.volume.flatMap((v) => [v.sets, v.previous]))
  const diff = r.logged && r.wasLogged ? signed(r.totalSets - r.lastSets, 0) + ' 组' : ''
  return (
    <Card className={s.volume}>
      <Title
        icon={<ChartNoAxesColumn size={20} />}
        action={
          <div className={s.legend}>
            <span>
              前 7 天 <b>{r.wasLogged ? r.lastSets : '—'}</b>
            </span>
            <span>
              近 7 天 <b>{r.logged ? r.totalSets : '—'}</b>
            </span>
            {diff && <small>{diff}</small>}
          </div>
        }
      >
        肌群训练量
      </Title>
      <p className="meta">
        {r.logged
          ? '每项展示两周直接工作组。点选肌群，查看记录来源和参考范围。'
          : '近 7 天尚未记录训练组，暂不判断训练量。'}
        {b.pause && '现在先暂停训练。'}
      </p>
      <ul className={s.groups}>
        {b.volume.map((v) => (
          <li key={v.muscle}>
            <button
              type="button"
              className={'tone-' + (r.logged ? v.tone : 'muted')}
              onClick={() => pick(v.muscle)}
              aria-label={
                v.muscle +
                '，前 7 天 ' +
                (r.wasLogged ? v.previous + ' 组' : '无记录') +
                '，近 7 天 ' +
                (r.logged ? v.sets + ' 组，' + v.status : '无记录') +
                '，查看明细'
              }
            >
              <span>
                <strong>{v.muscle}</strong>
                <span>{r.logged ? v.status : '待记录'}</span>
                <ChevronRight size={15} />
              </span>
              {[v.previous, v.sets].map((amount, i) => (
                <span key={i} aria-hidden="true">
                  <i>
                    <i style={{ width: (100 * amount) / scale + '%' }} />
                  </i>
                  <b>{(i ? r.logged : r.wasLogged) ? amount : '—'}</b>
                </span>
              ))}
            </button>
          </li>
        ))}
      </ul>
      <Science label="组数与参考区间">
        <p>
          不计热身组，每个 <Term>RIR</Term> ≤ 4 的工作组只计入主肌群一次。有组记录但该肌群没有直接工作组时显示
          0，整周未记录训练组时显示 —。
        </p>
        <p>
          用 <Term>MEV</Term> 作为起点，<Term>MAV</Term> 作为适中区间上沿，<Term>MRV</Term>{' '}
          作为恢复压力观察线。系统根据肌群和训练年限给出粗略参考，组数要结合疲劳和动作表现来看。
        </p>
      </Science>
      <Modal open={!!load} title={chosen + ' · 直接工作组'} onClose={() => pick(undefined)}>
        {load && <MuscleDetail load={load} r={r} />}
      </Modal>
    </Card>
  )
}

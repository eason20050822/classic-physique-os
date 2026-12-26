import { useState } from 'react'
import {
  ArrowRight,
  CalendarClock,
  ChartSpline,
  ChevronRight,
  CircleCheck,
  Dumbbell,
  NotebookPen,
  Pencil,
  ShieldCheck,
} from 'lucide-react'
import { references } from '@/data'
import { evidence } from '@/data/evidence'
import { dayLabel, getDay, signed } from '@/lib/time'
import { navigate, notify, setDate, useApp } from '@/state'
import { isoDate } from '@/types'
import { Button, Card, Gloss, Science, Tag, Title } from '@/ui'
import Curve from './Curve'
import { Links } from './Links'
import LogEditor from './LogEditor'
import Morning from './Morning'
import { calendarForView, countdown, measured, metrics, numberText, shortDate } from './records'
import type { CalendarDay, Metric } from './records'
import s from './week.module.css'

const fluidEvidence = evidence.find((item) => item.title === '饮水、钠钾与巅峰周')
const papers: [string, string][] = [
  ['补碳交叉试验', references['peak-week/plan'][0]],
  ['运动补液立场声明', references['peak-week/plan'][1]],
  ['赛前饮食调查', references['peak-week/plan'][2]],
  ['补碳与胃肠反应', references['peak-week/plan'][3]],
  ['短暂停训研究', references['peak-week/plan'][4]],
  ['弯举后的肌厚变化', references['peak-week/plan'][5]],
]

function AdviceCard({ entry, onEdit }: { entry: CalendarDay; onEdit: () => void }) {
  const { brain } = useApp()
  const future = entry.difference > 0
  const restFirst =
    entry.selected &&
    (brain.deload || brain.soreJoints.length > 0 || brain.alerts.some((a) => a.key === 'lab-review'))
  const stop = brain.pause
  const valid = isoDate.safeParse(entry.date).success
  function switchDate() {
    if (setDate(entry.date)) notify('全站日期已切换到 ' + entry.date, 'blue')
    else notify('该日期超出可记录范围。', 'red')
  }
  return (
    <Card className={s.advice}>
      <div className={s.adviceHeader}>
        <div className={s.dayIndex}>{countdown(entry.offset)}</div>
        <div>
          <small>
            {dayLabel(entry.date)} · {entry.selected ? '当前日期' : future ? '计划预览' : '历史计划'}
          </small>
          <h2>{stop ? '先处理暂停提醒' : restFirst ? '优先休息' : entry.name}</h2>
        </div>
      </div>
      {stop ? (
        <p>先停练并复核当天状态。此处只展示计划参考和已有记录，暂停额外调整。</p>
      ) : (
        <>
          <p>
            <Gloss>{restFirst ? '先复核恢复状态和身体感受，暂缓额外调整。' : entry.simple}</Gloss>
          </p>
          <div className={s.adviceBlock}>
            <h3>
              <Dumbbell size={17} />
              训练安排
            </h3>
            <p>
              <Gloss>
                {restFirst
                  ? '今天先休息。日历为原计划上限，等不适消退并复核恢复情况后再练。'
                  : entry.training}
              </Gloss>
            </p>
          </div>
          <div className={s.adviceBlock}>
            <h3>
              <CircleCheck size={17} />
              当天复核
            </h3>
            <p>
              <Gloss>{entry.checkpoint}</Gloss>
            </p>
          </div>
          <Science label="计划依据">
            <p>
              <Gloss>{entry.science}</Gloss>
            </p>
            <Links items={papers} />
          </Science>
        </>
      )}
      <div className={s.dateActions}>
        {valid && !future && (
          <Button variant="gold" onClick={onEdit}>
            <Pencil />
            编辑 {shortDate(entry.date)} 实测
          </Button>
        )}
        {valid && !entry.selected && (
          <Button variant={future ? 'gold' : 'outline'} onClick={switchDate}>
            <CalendarClock />
            切至 {shortDate(entry.date)}
            {future ? ' 查看记录' : ''}
          </Button>
        )}
        {!valid && <p className="meta">此日期超出可录入范围。可在体型页修改比赛日。</p>}
      </div>
    </Card>
  )
}

function WeekChart({
  entries,
  entry,
  select,
}: {
  entries: CalendarDay[]
  entry: CalendarDay
  select: (offset: number) => void
}) {
  const [metric, setMetric] = useState<Metric>(metrics[0])
  return (
    <Card className={s.schedule}>
      <Title
        icon={<ChartSpline size={20} />}
        action={
          <Tag tone={entry.difference > 0 ? 'muted' : 'blue'}>
            {entry.difference > 0 ? '仅预览规划' : entry.selected ? '当前日期' : '历史对照'}
          </Tag>
        }
      >
        {metric.name}走势
      </Title>
      <Curve entries={entries} selected={entry} metric={metric} choose={select} />
      <div className={s.matrixHead}>
        <h3>
          {shortDate(entry.date)} · {countdown(entry.offset)}
        </h3>
        <p className="meta">
          <span className="gold">规划 / 参考</span> 与 <span className={s.blue}>实测</span>
        </p>
      </div>
      <div className={s.matrix} role="group" aria-label="选择走势指标">
        {metrics.map((item) => {
          const { name, unit, key, digits } = item
          const value = entry.actual?.[key]
          return (
            <button
              type="button"
              key={key}
              aria-pressed={metric.key === key}
              onClick={() => setMetric(item)}
              aria-label={
                name +
                '走势，规划或参考 ' +
                entry[key] +
                unit +
                (value === undefined ? '，无实测' : '，实测 ' + numberText(value, digits) + unit)
              }
            >
              <span>
                {name} <small>{unit}</small>
              </span>
              <span className={s.amount}>
                <b className="gold">{entry[key]}</b>
                <i aria-hidden="true">/</i>
                <b className={value === undefined ? 'muted' : s.blue}>{numberText(value, digits)}</b>
              </span>
            </button>
          )
        })}
      </div>
      <div className={s.legendNote}>
        <small>
          {entry.protected
            ? '保护模式 · 暂停碳水调整'
            : (entry.constrained ? '已复核热量下限 · ' : '') +
              '碳水较基准约 ' +
              signed(entry.change, 0) +
              '%'}
          {' · '}训练负荷按原定工作组数计
        </small>
        <p className="meta">组数和有氧为演练上限，休息日不加练。饮水、钠、钾仅作日常参考，无需追满。</p>
      </div>
    </Card>
  )
}

function DailyRecord({ onEdit }: { onEdit: () => void }) {
  const { date, day } = useApp()
  const values = measured(day)
  const count = metrics.filter(({ key }) => values[key] !== undefined).length
  return (
    <Card className={s.daily}>
      <Title
        icon={<NotebookPen size={19} />}
        sub={date + ' · 已记 ' + count + ' / 6 项'}
        action={
          <Button variant="outline" onClick={onEdit}>
            <Pencil />
            {count ? '编辑实测' : '记录实测'}
          </Button>
        }
      >
        当日实测
      </Title>
      <dl className={s.totals}>
        {metrics.map(({ key, name, digits, unit }) => (
          <div key={key}>
            <dt>{name}</dt>
            <dd>
              {numberText(values[key], digits)}
              {values[key] !== undefined && <small>{unit}</small>}
            </dd>
          </div>
        ))}
      </dl>
      {day.peak?.notes && (
        <p className={s.note}>
          <Gloss>{day.peak.notes}</Gloss>
        </p>
      )}
      <p className="meta">饮水和有氧随原日志更新。编辑实测时可从当天饮食抄入碳水、钠和钾。</p>
      <div className={s.routes}>
        <Button variant="ghost" onClick={() => navigate('nutrition')}>
          饮食记录
          <ChevronRight />
        </Button>
        <Button variant="ghost" onClick={() => navigate('recovery')}>
          恢复记录
          <ChevronRight />
        </Button>
      </div>
    </Card>
  )
}

function Safety() {
  return (
    <Card className={s.safety}>
      <Title icon={<ShieldCheck size={20} />}>全周保持平常的饮水与调味</Title>
      <p>
        不断水、不强灌、不用利尿剂，不为外观临时改变钠钾摄入。头晕、痉挛或异常乏力时停练并找医护。若出现胸痛、昏厥或严重呼吸困难，立即呼叫急救。
      </p>
      {fluidEvidence && (
        <Science label="饮水和钠钾的参考范围">
          <Gloss>{fluidEvidence.method}</Gloss>
          <Links items={fluidEvidence.links} />
        </Science>
      )}
    </Card>
  )
}

export default function Week() {
  const { date, profile, lib, brain } = useApp()
  const entries = calendarForView(profile, lib, date)
  const [offset, setOffset] = useState(
    () => entries.find((item) => item.selected)?.offset ?? (brain.daysLeft < 0 ? 0 : -7),
  )
  const [editing, setEditing] = useState<string>()
  const selected = entries.find((item) => item.offset === offset) ?? entries[0]
  const outside = !entries.some((item) => item.selected)
  return (
    <>
      {(outside || brain.phase !== '巅峰周') && (
        <p className={s.context}>
          <CalendarClock size={16} />
          <span>
            {profile.person.goal === '备赛'
              ? outside
                ? '当前日期在巅峰周之外，'
                : '当前为' + brain.phase + '阶段，'
              : '当前目标是' + profile.person.goal + '，'}
            以下八日计划仅供演练。{selected.difference > 0 && '切到对应日期再查看实测。'}
          </span>
        </p>
      )}
      <div className={s.pair}>
        <WeekChart entries={entries} select={setOffset} entry={selected} />
        <AdviceCard entry={selected} onEdit={() => setEditing(selected.date)} />
      </div>
      <div className={s.pair}>
        <Morning />
        <div className="stack">
          <DailyRecord onEdit={() => setEditing(date)} />
          <button className={s.poseLink} type="button" onClick={() => navigate('peak', lib.poses[0].id)}>
            <img src={import.meta.env.BASE_URL + 'images/poses.webp'} alt="" width={2014} height={781} />
            <span>
              五项规定造型分解
              <ArrowRight size={18} />
            </span>
          </button>
        </div>
      </div>
      <Safety />
      {editing && editing <= date && (
        <LogEditor key={editing} day={getDay(profile, editing)} close={() => setEditing(undefined)} />
      )}
    </>
  )
}

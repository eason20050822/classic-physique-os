import { useMemo, useState } from 'react'
import { Bike, ChartNoAxesCombined, ChevronRight, Dumbbell, Footprints, PenLine } from 'lucide-react'
import { evidence } from '@/data/evidence'
import { mean, signed } from '@/lib/time'
import { navigate, notify, setDate, useApp } from '@/state'
import type { Day } from '@/types'
import { Button, Card, Gloss, Insight, Science, Segments, Title } from '@/ui'
import { energyPoint, historyDays, integer, shortDate } from './model'
import type { EnergyPoint } from './model'
import { Plot } from './Plot'
import type { Series } from './Plot'
import s from './trends.module.css'

const tasks = [
  { value: 'steps', label: '步数' },
  { value: 'minutes', label: '有氧时长' },
  { value: 'trainingMinutes', label: '力量时长' },
] as const
const periods = [
  { value: '7', label: '7 天' },
  { value: '14', label: '14 天' },
  { value: '30', label: '30 天' },
] as const
const metrics = [
  { value: 'deficit', label: '净缺口' },
  { value: 'balance', label: '摄入与消耗' },
  { value: 'exercise', label: '运动消耗' },
] as const
const method = evidence.find((e) => e.title === '每日净缺口估算')
const gold = 'var(--gold)',
  blue = 'var(--blue)'

function DailyActivity({ day }: { day: Day }) {
  const r = day.recovery
  return (
    <dl className={s.detail}>
      <div>
        <dt>
          <Footprints size={16} />
          步数
        </dt>
        <dd>{integer(r?.steps)}</dd>
      </div>
      <div>
        <dt>
          <Bike size={16} />
          {r?.cardio ?? '有氧'}
        </dt>
        <dd>
          {integer(r?.minutes)} <small>分钟</small>
        </dd>
      </div>
      <div>
        <dt>
          <Dumbbell size={16} />
          力量
        </dt>
        <dd>
          {integer(r?.trainingMinutes)} <small>分钟</small>
        </dd>
      </div>
    </dl>
  )
}

export function Activity({ days, edit }: { days: Day[]; edit: () => void }) {
  const { brain } = useApp()
  const [task, chooseTask] = useState<(typeof tasks)[number]['value']>('steps')
  const readings = days.map((d) => d.recovery?.[task])
  const count = readings.filter((n) => n !== undefined).length
  const title = tasks.find((t) => t.value === task)!.label
  const unit = task === 'steps' ? '步' : '分钟'
  const average = task === 'steps' ? brain.steps : mean(readings)
  return (
    <Card className={s.trends}>
      <Title
        icon={<Footprints size={19} />}
        action={
          <Button variant="outline" onClick={edit}>
            <PenLine />
            记录活动
          </Button>
        }
      >
        有氧与活动
      </Title>
      <div className={s.tabs}>
        <Segments items={tasks} value={task} label="活动趋势" onChange={chooseTask} />
      </div>
      <div className={s.caption}>
        <span className={s.legend}>
          <i style={{ background: blue }} />近 7 天平均{title}
        </span>
        <span>
          <b className="figure">{integer(average)}</b> {unit}
        </span>
      </div>
      <Plot
        title={title + '趋势'}
        dates={days.map((d) => d.date)}
        unit={unit}
        series={[{ title, color: blue, values: readings }]}
        emptyText={'近 7 天还没记录' + title + '，可在“记录活动”中补记。'}
      >
        {(i) => <DailyActivity day={days[i]} />}
      </Plot>
      <p className={s.note}>
        近 7 天有 {count} 天记录了{title}，空白日不计入均值。步数仅看变化，不重复折算热量。
      </p>
    </Card>
  )
}

function Detail({ point }: { point: EnergyPoint }) {
  const { date } = useApp()
  const day = point.date
  const absent = point.deficit === undefined
  const openDiary = () => {
    if (day === date || setDate(day)) navigate('nutrition')
    else notify('无法切换到该日期。', 'red')
  }
  return (
    <>
      <dl className={s.detail}>
        <div>
          <dt>{point.partial ? '已记摄入' : '全天摄入'}</dt>
          <dd>{integer(point.intake)}</dd>
        </div>
        <div>
          <dt>估计总消耗</dt>
          <dd>{integer(point.out)}</dd>
        </div>
        <div>
          <dt>净缺口</dt>
          <dd style={{ color: absent ? undefined : (point.deficit ?? 0) < 0 ? blue : gold }}>
            {signed(point.deficit, 0)}
          </dd>
        </div>
        <div>
          <dt>力量消耗</dt>
          <dd>{integer(point.strength)}</dd>
        </div>
        <div>
          <dt>有氧消耗</dt>
          <dd>{integer(point.cardio)}</dd>
        </div>
        <div>
          <dt>当日步数</dt>
          <dd>
            {integer(point.steps)} <small>步</small>
          </dd>
        </div>
      </dl>
      <div className={s.diary}>
        <span>
          {point.partial
            ? '饮食还没记完，暂不估算缺口。'
            : absent
              ? '还没有摄入记录，暂不估算缺口。'
              : '热量单位为 kcal，正数表示缺口，负数表示盈余。'}
        </span>
        <Button variant={absent ? 'outline' : 'ghost'} className="small" onClick={openDiary}>
          {day !== date ? shortDate(day) + ' 饮食' : absent ? '补记饮食' : '查看饮食'}
          <ChevronRight />
        </Button>
      </div>
    </>
  )
}

function energySeries(points: EnergyPoint[], key: (typeof metrics)[number]['value']): Series[] {
  if (key === 'balance')
    return [
      { title: '饮食摄入', color: gold, values: points.map((p) => (p.partial ? undefined : p.intake)) },
      { title: '估计总消耗', color: blue, values: points.map((p) => p.out) },
    ]
  if (key === 'exercise')
    return [
      { title: '力量消耗', color: gold, values: points.map((p) => p.strength) },
      { title: '有氧消耗', color: blue, values: points.map((p) => p.cardio) },
    ]
  return [{ title: '净缺口', color: gold, negative: blue, values: points.map((p) => p.deficit) }]
}

export function Energy() {
  const { brain, date, profile, mode, lib } = useApp()
  const [period, changePeriod] = useState<(typeof periods)[number]['value']>('14')
  const [metric, changeMetric] = useState<(typeof metrics)[number]['value']>('deficit')
  const points = useMemo(
    () => historyDays(profile, date, Number(period), mode).map((d) => energyPoint(profile, d, lib)),
    [profile, date, lib, mode, period],
  )
  const count = points.filter((p) => p.deficit !== undefined).length
  const series = energySeries(points, metric)
  const key =
    metric === 'deficit'
      ? [
          { title: '缺口', color: gold },
          { title: '盈余', color: blue },
        ]
      : series
  const warning = brain.alerts.find((a) => ['protect', 'fast', 'plateau'].includes(a.key))
  return (
    <Card className={s.trends}>
      <Title
        icon={<ChartNoAxesCombined size={19} />}
        action={<Segments label="能量收支周期" items={periods} value={period} onChange={changePeriod} />}
      >
        能量收支
      </Title>
      <div className={s.tabs}>
        <Segments label="能量趋势" items={metrics} value={metric} onChange={changeMetric} />
      </div>
      <div className={s.caption}>
        <div>
          {key.map((line) => (
            <span className={s.legend} key={line.title}>
              <i style={{ background: line.color }} />
              {line.title}
            </span>
          ))}
          <span>kcal</span>
        </div>
        <span>
          {count}/{points.length} 天饮食记全
        </span>
      </div>
      <Plot
        key={period}
        title={metrics.find((m) => m.value === metric)!.label + '趋势'}
        unit="千卡"
        series={series}
        dates={points.map((p) => p.date)}
        emptyText={
          count ? '还缺运动时长，可先在活动记录中补充。' : '还没有记全饮食的日期，补记后才能估算收支。'
        }
      >
        {(i) => <Detail point={points[i]} />}
      </Plot>
      {warning && !brain.pause && <Insight advice={warning} />}
      <Science label="估算方法与局限">
        <p>净缺口用估计总消耗减去已记的全天摄入。餐单计划、空白日和未记完的日期都不计入曲线。</p>
        {method && (
          <p>
            <Gloss>{method.method}</Gloss>
          </p>
        )}
        <p>
          <Gloss>
            有氧没选类型时按 LISS 估算。没填时长不会修正日常消耗，明确填 0
            会按当天没做来修正。负重、节奏和坡度会影响实际消耗。
          </Gloss>
        </p>
        {method && (
          <div className={s.sources}>
            {method.links.map(([label, url]) => (
              <a key={url} href={url} target="_blank" rel="noreferrer">
                {label}
              </a>
            ))}
          </div>
        )}
      </Science>
    </Card>
  )
}

import { ChartNoAxesCombined, Crosshair, Radar as RadarIcon, Ruler, Target } from 'lucide-react'
import { measureTips } from '@/lib/physique'
import { fmt, round } from '@/lib/time'
import { Button, Card, Gloss, Title } from '@/ui'
import { Basis } from './Sources'
import { change, fieldName, names, readout, shortDate } from './readings'
import type { Measure, Reading } from './readings'
import s from './proportions.module.css'

type ChartProps = {
  rows: Reading[]
  selected: Measure
  select: (key: Measure) => void
}
const polar = (i: number) => (i * 2 * Math.PI) / 7 - Math.PI / 2
const xAt = (index: number, radius: number) => 160 + Math.cos(polar(index)) * radius
const yAt = (index: number, radius: number) => 144 + Math.sin(polar(index)) * radius
const point = (index: number, radius: number) => [xAt(index, radius), yAt(index, radius)].join(',')
const order: Measure[] = ['shoulders', 'chest', 'arm', 'thigh', 'calf', 'waist', 'shoulderWidth']

function Radar({ rows, selected, select }: ChartProps) {
  const axes = order.map((key) => rows.find((row) => row.key === key)!)
  const ratios = axes.map((r) => r.ratio).filter((r) => r !== undefined)
  // Zoom the common scale around the reference to show modest changes.
  // Leave padding around all observations even for unusual personal targets.
  const min = Math.max(0, Math.min(70, 10 * Math.floor((Math.min(1, ...ratios) * 100 - 5) / 10)))
  const max = Math.max(110, 10 * Math.ceil((Math.max(1, ...ratios) * 100 + 3) / 10))
  const scale = (ratio: number) => (102 * (ratio * 100 - min)) / (max - min)
  const ring = (r: number) => axes.map((_, index) => point(index, r)).join(' ')
  const coordinates = axes.map((r, i) => (r.ratio === undefined ? undefined : point(i, scale(r.ratio))))
  const full = ratios.length === axes.length
  const summary = axes
    .map(
      (r) =>
        names[r.key] +
        (r.latest ? ' ' + readout(r.latest.value) + ' 厘米' : '未记录') +
        '，参考 ' +
        readout(r.target) +
        ' 厘米',
    )
    .join('。')
  return (
    <>
      <div className={s.legend}>
        <span>
          <i /> 最近记录
        </span>
        <span>
          <i /> 目标 100%
        </span>
        <small>
          中心 {min}% · 外圈 {max}%
        </small>
      </div>
      <div className={s.radar}>
        <svg viewBox="0 0 320 284" role="img" aria-label={'七项古典比例雷达图，按各自目标归一化。' + summary}>
          <polygon points={ring(102)} fill="var(--bg)" fillOpacity="0.3" />
          {[0.25, 0.5, 0.75, 1].map((k) => (
            <polygon key={k} points={ring(102 * k)} className={s.grid} />
          ))}
          {axes.map(({ key }, i) => (
            <line
              key={key}
              className={key === selected ? s.activeSpoke : s.grid}
              x1={160}
              y1={144}
              x2={xAt(i, 102)}
              y2={yAt(i, 102)}
            />
          ))}
          {full && <polygon points={coordinates.join(' ')} fill="var(--gold)" fillOpacity=".15" />}
          <polygon points={ring(scale(1))} className={s.target} />
          {coordinates.map((p, i) => {
            const next = coordinates[(i + 1) % axes.length]
            // Do not bridge a missing axis or treat a missing value as zero.
            return p && next && <polyline key={i} className={s.outline} points={p + ' ' + next} />
          })}
          {axes.map(({ key, ratio }, i) => {
            if (ratio === undefined) return null
            const active = key === selected
            return (
              <g key={key} transform={'translate(' + point(i, scale(ratio)) + ')'}>
                {active && <circle r={8} fill="var(--gold)" fillOpacity=".18" />}
                <circle r={active ? 4.7 : 3.6} className={s.dot} />
              </g>
            )
          })}
        </svg>
        {axes.map((row, i) => (
          <button
            key={row.key}
            type="button"
            className={s.axis}
            style={{ left: (xAt(i, 135) / 320) * 100 + '%', top: (yAt(i, 125) / 284) * 100 + '%' }}
            aria-pressed={row.key === selected}
            aria-label={
              '查看' +
              fieldName(row.key) +
              '，最近记录 ' +
              readout(row.latest?.value) +
              '，目标 ' +
              readout(row.target) +
              ' 厘米'
            }
            onClick={() => select(row.key)}
          >
            <span>{names[row.key]}</span>
            <b>{readout(row.latest?.value)}</b>
          </button>
        ))}
      </div>
    </>
  )
}

function Ratio({ numerator, waist }: { numerator: Reading; waist: Reading }) {
  const ratio = numerator.latest && waist.latest ? numerator.latest.value / waist.latest.value : undefined
  return (
    <div>
      <span>{numerator.key === 'shoulders' ? '肩腰比' : '大腿腰比'}</span>
      <div>
        <b className="figure">{fmt(ratio, 2)}</b>
        <small>目标 {fmt(numerator.target / waist.target, 2)}</small>
      </div>
    </div>
  )
}

export function Proportions({ rows, selected, select, edit }: ChartProps & { edit: () => void }) {
  const active = rows.find((r) => r.key === selected)!
  const waist = rows.find((r) => r.key === 'waist')!
  const shoulder = rows.find((r) => r.key === 'shoulders')!
  const thigh = rows.find((r) => r.key === 'thigh')!
  const mixed = [shoulder, thigh].some((r) => r.latest && waist.latest && r.latest.date !== waist.latest.date)
  const count = rows.filter((r) => r.latest).length
  return (
    <Card className={s.reference}>
      <Title
        icon={<RadarIcon size={20} />}
        action={
          <Button className="small" variant="outline" onClick={edit}>
            <Target />
            调整目标
          </Button>
        }
      >
        古典比例
      </Title>
      <Radar rows={rows} selected={selected} select={select} />
      <div className={s.readout} aria-live="polite">
        <strong>{names[active.key]}</strong>
        <span>{active.latest ? readout(active.latest.value) + ' cm' : '未记录'}</span>
        <span>目标 {readout(active.target)} cm</span>
      </div>
      <div className={s.ratios}>
        <Ratio numerator={shoulder} waist={waist} />
        <Ratio numerator={thigh} waist={waist} />
      </div>
      <p className={s.disclaimer}>
        {count === 0
          ? '先记录肩围、腰围和大腿围，就能看比例。'
          : mixed
            ? '最近读数来自不同日期，建议同日复量。'
            : '肩腰比使用肩围。'}
        目标仅供个人审美参考。
      </p>
      <Basis topic="ratios" label="比例怎么算" />
    </Card>
  )
}

function gapLabel(value: number | undefined) {
  if (value === undefined) return '尚无记录'
  if (round(value, 2) === 0) return '与目标一致'
  return (value < 0 ? '低于目标 ' : '高于目标 ') + readout(Math.abs(value)) + ' cm'
}

function GapBar({ value, span }: { value: number | undefined; span: number }) {
  const width = value === undefined ? 0 : (Math.abs(value) / span) * 50
  return (
    <span
      className={s.bar}
      aria-hidden="true"
      style={value === undefined ? { visibility: 'hidden' } : undefined}
    >
      {value !== undefined && <i className={value < 0 ? s.before : s.after} style={{ width: width + '%' }} />}
    </span>
  )
}

export function Differences({
  rows,
  selected,
  select,
  history,
  record,
  date,
}: ChartProps & {
  history: (key: Measure) => void
  record: () => void
  date: string
}) {
  const span = Math.max(0.1, ...rows.map((r) => Math.abs(r.difference ?? 0)))
  const active = rows.find((r) => r.key === selected)!
  const complete = rows.every((r) => r.latest?.date === date)
  return (
    <Card className={s.comparison}>
      <Title icon={<Ruler size={20} />} action={<span className="meta">单位 cm</span>}>
        围度对照
      </Title>
      <div className={s.legend}>
        <span>
          <i /> 低于目标
        </span>
        <span>
          <i /> 高于目标
        </span>
        <small>差值 = 最近记录 − 目标</small>
      </div>
      <div className={s.sheet} role="group" aria-label="围度差值，点击部位查看测量方法和前次记录">
        <div className={s.heading} aria-hidden="true">
          <span>部位</span>
          <span>最近</span>
          <span>目标</span>
          <span className={s.zero}>0</span>
          <span>差值</span>
          <span>较上次</span>
        </div>
        {rows.map((row) => {
          const { key, difference, latest, target, delta } = row
          const color =
            difference === undefined || round(difference, 2) === 0 ? '' : difference < 0 ? 'gold' : s.blue
          return (
            <button
              type="button"
              className={s.entry}
              key={key}
              aria-pressed={key === selected}
              aria-label={
                fieldName(key) +
                '，' +
                (latest ? latest.date + ' 记录 ' + readout(latest.value) + ' cm' : '未记录') +
                '，目标 ' +
                readout(target) +
                ' cm，' +
                gapLabel(difference) +
                (delta === undefined ? '' : '，较上次 ' + change(delta) + ' cm')
              }
              onClick={() => select(key)}
            >
              <span>{names[key]}</span>
              <strong>
                {readout(latest?.value)}
                {latest && latest.date !== date && <small>{shortDate(latest.date)}</small>}
              </strong>
              <span className="muted">{readout(target)}</span>
              <GapBar value={difference} span={span} />
              <span className={color}>{change(difference)}</span>
              <span className="muted">{change(delta)}</span>
            </button>
          )
        })}
      </div>
      <div className={s.detail} aria-live="polite">
        <div className={s.detailTop}>
          <h3>
            <Crosshair size={16} />
            {fieldName(active.key)}
          </h3>
          {active.latest ? (
            <Button variant="ghost" className="small" onClick={() => history(active.key)}>
              <ChartNoAxesCombined />
              看趋势
            </Button>
          ) : (
            <Button variant="outline" className="small" onClick={record}>
              补记围度
            </Button>
          )}
        </div>
        <p className={s.observations}>
          {active.latest ? active.latest.date + ' · ' + readout(active.latest.value) + ' cm' : '尚无记录'}
          {active.prior && (
            <span>
              上次 {active.prior.date} · {readout(active.prior.value)} cm
            </span>
          )}
        </p>
        <p>
          <Gloss>{measureTips[active.key]}</Gloss>
        </p>
      </div>
      {!complete && <p className="meta">各项分别取截至 {date} 的最近一次记录，空白处保留为 —。</p>}
    </Card>
  )
}

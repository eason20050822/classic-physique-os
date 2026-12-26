import { useId, useState } from 'react'
import { ChevronDown, DraftingCompass, ExternalLink, RotateCcw, ShieldCheck } from 'lucide-react'
import { forceValue, mechanisms } from '@/data/mechanics'
import type { Equipment } from '@/types'
import { Button, Card, Gloss, Science, Segments, Title } from '@/ui'
import { Diagram } from './Diagram'
import { EquipmentPhoto } from './Shared'
import { lines } from './catalog'
import type { Line, MetricLine } from './catalog'
import s from './ForceLab.module.css'

const masses: Record<MetricLine, string> = {
  重力垂直: '负重质量',
  弧形杠杆: '单侧挂片质量',
  直线导轨: '滑车与挂片总质量',
  滑轮牵引: '配重质量',
  凸轮传动: '配重质量',
  人体支撑: '运动部分质量',
}
const pulleyOptions = [
  { value: '1', label: '1∶1' },
  { value: '2', label: '2∶1' },
  { value: '4', label: '4∶1' },
]
const caveats: Record<string, string> = {
  'horizontal-press': '图中只演示斜轨滑车的重力分量。水平插片式腿推的阻力不能用此图换算。',
  smith: '图中以纯滑车为例，未计史密斯杆的平衡配重。',
  assisted: '图中演示手拉绳索。辅助引体机的配重提供助力，不能用图中数值估算自重负荷。',
  'belt-squat': '图中演示绳索牵引前臂的原理，腰带深蹲的髋部受力需要另行分析。',
}

function Slider({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  unit: string
  onChange: (value: number) => void
}) {
  const id = useId()
  const text = value + (unit === '°' ? '' : ' ') + unit
  return (
    <div className={s.slider}>
      <div>
        <label htmlFor={id}>{label}</label>
        <span>{text}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
        aria-valuetext={text}
      />
    </div>
  )
}

// All points use the same model, mass and ratio as the main readout.
function Curve({
  line,
  value,
  mass,
  ratio,
}: {
  line: MetricLine
  value: number
  mass: number
  ratio: number
}) {
  const m = mechanisms[line]
  const values = Array.from({ length: m.max - m.min + 1 }, (_, i) => forceValue(line, mass, m.min + i, ratio))
  const peak = Math.max(...values.filter((v): v is number => v !== undefined))
  if (!Number.isFinite(peak) || peak <= 0) return null
  function point(input: number, index: number) {
    return { x: 6 + (108 * index) / (values.length - 1), y: 39 - (33 * input) / peak }
  }
  const points = values.flatMap((v, i) => (v === undefined ? [] : [point(v, i)]))
  const marker = points[value - m.min]
  if (!marker) return null
  const trace = points.map((p) => p.x + ',' + p.y).join(' ')
  return (
    <div className={s.curve}>
      <svg
        role="img"
        viewBox="0 0 120 45"
        fill="none"
        aria-label={
          '固定其余参数，' +
          m.input +
          '从' +
          m.min +
          '到' +
          m.max +
          m.unit +
          '时，' +
          m.result +
          '最大为' +
          peak +
          ' ' +
          m.outUnit +
          '，圆点标出当前读数。'
        }
      >
        <path d="M6 5V39H114" stroke="#444850" />
        <path d="M6 6H114" stroke="#383b41" strokeDasharray="3 4" />
        <polygon points={'6,39 ' + trace + ' 114,39'} fill="#e6c27f12" />
        <polyline points={trace} stroke="var(--gold)" strokeWidth={1.75} />
        <path d={'M' + marker.x + ' ' + marker.y + 'V39'} stroke="#d4b680" strokeDasharray="2 2" />
        <circle cx={marker.x} cy={marker.y} r={3.5} fill="var(--gold-hi)" stroke="#18191b" />
      </svg>
      <div>
        <span>
          {m.min}
          {m.unit}
        </span>
        <span>
          {m.max}
          {m.unit}
        </span>
      </div>
    </div>
  )
}

function ModelReference({ line }: { line: Line }) {
  return (
    <a className={s.link} href={mechanisms[line].reference} target="_blank" rel="noreferrer">
      OpenStax 力学原理 <ExternalLink size={14} />
    </a>
  )
}

function Simulation({ line, machine }: { line: MetricLine; machine?: Equipment }) {
  const m = mechanisms[line]
  const [mass, setMass] = useState(20)
  const [value, setValue] = useState(m.initial)
  const [ratio, setRatio] = useState('1')
  const result = forceValue(line, mass, value, Number(ratio))
  const touched = mass !== 20 || value !== m.initial || ratio !== '1'
  const warning = machine && caveats[machine.id]
  return (
    <>
      <div className={s.modelHead}>
        <h3>{m.label}</h3>
        <Button
          variant="ghost"
          aria-label="重置实验参数"
          disabled={!touched}
          onClick={() => {
            setMass(20)
            setValue(m.initial)
            setRatio('1')
          }}
        >
          <RotateCcw />
          复位
        </Button>
      </div>
      <div className={s.board}>
        <Diagram line={line} value={value} change={setValue} />
        <div className={s.readout}>
          <div>
            <small>{m.result}</small>
            <output aria-label={m.result}>
              <strong>{result === undefined ? '—' : result.toFixed(1)}</strong> {m.outUnit}
            </output>
          </div>
          <Curve line={line} value={value} mass={mass} ratio={Number(ratio)} />
        </div>
      </div>
      <div className={s.controls}>
        <Slider label={m.input} value={value} min={m.min} max={m.max} unit={m.unit} onChange={setValue} />
        <Slider
          label={masses[line]}
          value={mass}
          min={1}
          max={line === '直线导轨' ? 300 : 180}
          unit="kg"
          onChange={setMass}
        />
        {line === '滑轮牵引' && (
          <div className={s.ratio}>
            <span>理想滑轮倍率</span>
            <Segments label="理想滑轮倍率" items={pulleyOptions} value={ratio} onChange={setRatio} />
          </div>
        )}
      </div>
      <p className={s.limit}>
        {warning || '简化结构示意，仅比较参数变化。读数不能直接当作训练重量或肌肉受力。'}
      </p>
      <p className={s.simple}>
        <Gloss>{m.simple}</Gloss>
      </p>
      <Science label={machine ? '器械原理与模型边界' : '公式与适用条件'}>
        {machine && (
          <p className={s.mechanics}>
            <Gloss>{machine.mechanics}</Gloss>
          </p>
        )}
        <p>
          <Gloss>{m.limitation}</Gloss>
        </p>
        <ModelReference line={line} />
      </Science>
    </>
  )
}

function Contact({ machine }: { machine?: Equipment }) {
  const m = mechanisms['穿戴辅助']
  const wearable = !machine || machine.line === '穿戴辅助'
  return (
    <div className={s.contact}>
      {!machine && (
        <div className={s.gearArt}>
          <EquipmentPhoto index={6} />
        </div>
      )}
      <h3>{wearable ? m.label : '接触与固定'}</h3>
      <p>
        <Gloss>{machine?.mechanics ?? m.simple}</Gloss>
      </p>
      <p className={s.limit}>
        {wearable ? m.limitation : '这里只检查接触和固定情况，无法用单一力矩表示配件的效果。'}
      </p>
      {wearable && <ModelReference line="穿戴辅助" />}
    </div>
  )
}

export function EquipmentLab({ machine }: { machine: Equipment }) {
  const { line } = machine
  const gear = machine.category === '护具与配件' || line === '穿戴辅助'
  return (
    <Card className={s.lab}>
      <Title icon={gear ? <ShieldCheck size={20} /> : <DraftingCompass size={20} />}>
        {gear ? '受力说明' : '力线实验室'}
      </Title>
      {line === '穿戴辅助' || machine.category === '护具与配件' ? (
        <Contact machine={machine} />
      ) : (
        <Simulation line={line} machine={machine} />
      )}
    </Card>
  )
}

export function Explorer({ line, setLine }: { line: Line; setLine: (line: Line) => void }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <Card className={s.lab + ' ' + s.explorer}>
      <div className={s.desktop}>
        <Title icon={<DraftingCompass size={20} />}>力线实验室</Title>
      </div>
      <button
        type="button"
        className={s.mobile}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <DraftingCompass size={20} />
        <strong>力线实验室</strong>
        <span>{line}</span>
        <ChevronDown size={17} />
      </button>
      <div id={id} className={s.content} data-open={open}>
        <select
          aria-label="选择力线模型"
          value={line}
          onChange={(e) => {
            const next = lines.find((item) => item === e.target.value)
            if (next) setLine(next)
          }}
        >
          {lines.map((item) => (
            <option key={item} value={item}>
              {item} · {mechanisms[item].label}
            </option>
          ))}
        </select>
        {line === '穿戴辅助' ? <Contact /> : <Simulation key={line} line={line} />}
      </div>
    </Card>
  )
}

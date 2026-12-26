import type { PointerEvent } from 'react'
import { mechanisms } from '@/data/mechanics'
import { clamp } from '@/lib/time'
import type { MetricLine } from './catalog'
import s from './ForceLab.module.css'

type Point = { x: number; y: number }
type Model = { line: MetricLine; value: number; change: (next: number) => void }
const rad = Math.PI / 180
const gold = 'var(--gold-hi)'
const blue = 'var(--blue)'
const outline = '#707781'
const steel = '#363d47'
const dark = '#15171c'
const labels: Record<MetricLine, [string, string]> = {
  重力垂直: ['重力', '水平力臂'],
  弧形杠杆: ['挂片重力', '水平力臂'],
  滑轮牵引: ['绳索拉力', '垂直力臂'],
  直线导轨: ['重力', '沿轨分力'],
  凸轮传动: ['钢索拉力', '垂直力臂'],
  人体支撑: ['重力', '水平距离'],
}

function Arrow({
  x,
  y,
  dx,
  dy,
  color = gold,
}: {
  x: number
  y: number
  dx: number
  dy: number
  color?: string
}) {
  const length = Math.hypot(dx, dy)
  if (length < 0.01) return null
  const head = Math.min(10, length * 0.7)
  return (
    <g transform={'translate(' + x + ' ' + y + ') rotate(' + Math.atan2(dy, dx) / rad + ')'} stroke={color}>
      <path d={'M0 0H' + (length - head * 0.65)} strokeWidth={color === blue ? 2.6 : 3.6} />
      <path
        d={'M' + length + ' 0l-' + head + ' ' + head * 0.5 + 'v-' + head + 'Z'}
        stroke="none"
        fill={color}
      />
    </g>
  )
}
function Hinge({ x, y }: { x: number; y: number }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <circle r={12} fill={dark} stroke="#a3a9b3" strokeWidth={2} />
      <circle r={6} fill={steel} stroke={outline} strokeWidth={2} />
      <path d="M-2 2L2 -2" stroke="#a3a9b3" strokeWidth={2} />
    </g>
  )
}
function Measure({ x, y, to }: { x: number; y: number; to: number }) {
  return (
    <path
      d={'M' + x + ' ' + y + 'H' + to + ' M' + x + ' ' + (y - 4) + 'v8 M' + to + ' ' + (y - 4) + 'v8'}
      stroke={blue}
      strokeWidth={2.2}
    />
  )
}
function Handle({ x, y, line, change, read }: Point & Omit<Model, 'value'> & { read: (p: Point) => number }) {
  const { min, max } = mechanisms[line]
  function move(e: PointerEvent<SVGCircleElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const matrix = e.currentTarget.ownerSVGElement?.getScreenCTM()
    if (matrix) {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
      change(clamp(Math.round(read(p)), min, max))
    }
  }
  return (
    <g aria-hidden="true">
      <circle cx={x} cy={y} r={15} fill="#e6c27f24" stroke={gold} strokeWidth={1.2} strokeDasharray="2 3" />
      <circle cx={x} cy={y} r={6.5} fill={gold} stroke={dark} strokeWidth={2} />
      <circle
        cx={x}
        cy={y}
        r={26}
        fill="transparent"
        className={s.drag}
        onPointerDown={(e) => {
          if (e.button === 0 && e.isPrimary) e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={move}
        onPointerUp={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId)
        }}
      />
    </g>
  )
}

function Lever({ line, value, change }: Model) {
  const x = 133,
    y = 89,
    length = 72
  const endX = x + length * Math.sin(value * rad),
    endY = y + length * Math.cos(value * rad)
  const max = mechanisms[line].max * rad
  return (
    <>
      <g stroke={outline} strokeDasharray="4 5">
        <path d={'M' + x + ' 18V205 M' + endX + ' ' + endY + 'V205'} />
        <path
          d={
            'M' +
            x +
            ' ' +
            (y + length) +
            'a72 72 0 0 0 ' +
            length * Math.sin(max) +
            ' ' +
            (length * Math.cos(max) - length)
          }
        />
      </g>
      <g transform={'translate(' + x + ' ' + y + ') rotate(' + -value + ')'}>
        <rect x={-7} y={-5} width={14} height={length + 11} rx={5} stroke={outline} fill={steel} />
        <path d="M-3 7V70" stroke="#636d7a" strokeWidth={1.5} />
        {line === '弧形杠杆' ? (
          <>
            <circle cy={length} r={21} fill="#272a31" stroke="#8c929b" strokeWidth={2} />
            <circle cy={length} r={17} stroke="#515661" strokeWidth={3} />
          </>
        ) : (
          <g stroke="#999fa9" fill="#353c44">
            <rect x={-19} y={length - 4} width={38} height={8} rx={2} />
            {[-25, 15].map((pos) => (
              <rect key={pos} x={pos} y={length - 14} width={10} height={28} rx={3} />
            ))}
          </g>
        )}
      </g>
      <path
        d={
          'M' +
          x +
          ' ' +
          (y + 30) +
          'a30 30 0 0 0 ' +
          30 * Math.sin(value * rad) +
          ' ' +
          (30 * Math.cos(value * rad) - 30)
        }
        stroke={gold}
        strokeWidth={1.8}
      />
      <Hinge x={x} y={y} />
      <text x={x - 21} y={y + 5} textAnchor="end" fill="#ccd0d7">
        转轴
      </text>
      <Arrow x={endX} y={endY + 12} dx={0} dy={29} />
      <Measure x={x} y={205} to={endX} />
      <Handle
        line={line}
        x={endX}
        y={endY}
        change={change}
        read={(p) => Math.atan2(Math.max(0, p.x - x), p.y - y) / rad}
      />
    </>
  )
}

function Rail({ line, value, change }: Model) {
  const x = 166,
    y = 108,
    sin = Math.sin(value * rad),
    cos = Math.cos(value * rad)
  const lowX = x - 90 * cos,
    lowY = y + 90 * sin
  const dx = -73 * sin * cos,
    dy = 73 * sin * sin
  return (
    <>
      <path d={'M' + lowX + ' ' + lowY + 'h105'} stroke={outline} strokeDasharray="4 5" />
      <g transform={'translate(' + x + ' ' + y + ') rotate(' + -value + ')'}>
        <rect x={-94} y={-5} width={188} height={10} rx={5} fill={steel} stroke="#a3a9b3" strokeWidth={2} />
        <rect x={-33} y={-24} width={66} height={34} rx={5} fill={steel} stroke="#959ca7" strokeWidth={2} />
        <path d="M-28 -14H28 M-28 -7H28" stroke={outline} strokeWidth={2} />
        <circle cx={-22} cy={1} r={5} fill={dark} stroke="#979ea7" />
        <circle cx={22} cy={1} r={5} fill={dark} stroke="#979ea7" />
      </g>
      <path
        d={'M' + (lowX + 35) + ' ' + lowY + 'a35 35 0 0 0 ' + (35 * cos - 35) + ' ' + -35 * sin}
        stroke={gold}
        strokeWidth={1.8}
      />
      <path
        d={'M' + (x + dx) + ' ' + (y + dy) + 'L' + x + ' ' + (y + 73)}
        stroke={blue}
        strokeDasharray="3 4"
      />
      <Arrow x={x} y={y} dx={0} dy={73} />
      <Arrow x={x} y={y} dx={dx} dy={dy} color={blue} />
      <circle cx={x} cy={y} r={4} fill="#faf3de" />
      <Handle
        line={line}
        x={x + 90 * cos}
        y={y - 90 * sin}
        change={change}
        read={(p) => Math.atan2(Math.max(0, y - p.y), Math.max(0, p.x - x)) / rad}
      />
    </>
  )
}

function Pulley({ value, line, change }: Model) {
  const x = 182,
    y = 138,
    length = 107,
    sin = Math.sin(value * rad),
    cos = Math.cos(value * rad)
  // Project the elbow onto the line of the final cable segment.
  const footX = x - length * cos * cos,
    footY = y + length * sin * cos
  return (
    <>
      <path d="M75 138H315" stroke={outline} strokeDasharray="4 5" />
      <path d={'M' + x + ' ' + y + 'L' + footX + ' ' + footY} stroke={gold} strokeDasharray="4 5" />
      <path d="M75 138H182" stroke={outline} strokeWidth={15} />
      <path d="M75 138H182" stroke={steel} strokeWidth={12} />
      <path d={'M75 138L' + footX + ' ' + footY} stroke={blue} strokeWidth={2.6} />
      <circle cx={footX} cy={footY} r={3.4} fill={blue} />
      <text x={53} y={y + 6} fill="#ccd0d7" textAnchor="end">
        肘
      </text>
      <Hinge x={x - length} y={y} />
      <g transform={'translate(' + x + ' ' + y + ') rotate(' + -value + ')'}>
        <circle cx={108} cy={15} r={14} fill={steel} stroke={outline} strokeWidth={2} />
        <circle cx={108} cy={15} r={5} fill={dark} stroke={outline} />
        <path d="M0 0H108a15 15 0 0 1 15 15v18" stroke="#b7bec8" strokeWidth={3} />
        <Arrow x={11} y={0} dx={58} dy={0} />
        <rect x={-6} y={-11} width={12} height={22} rx={4} fill="#717983" stroke="#c6cbd1" />
      </g>
      <path
        d={'M' + (x + 36) + ' ' + y + 'a36 36 0 0 0 ' + (36 * cos - 36) + ' ' + -36 * sin}
        stroke={gold}
        strokeWidth={1.8}
      />
      <Handle
        line={line}
        x={x + 108 * cos}
        y={y - 108 * sin}
        change={change}
        read={(p) => Math.atan2(Math.max(0, y - p.y), p.x - x) / rad}
      />
    </>
  )
}

function Cam({ value, line, change }: Model) {
  const x = 141,
    y = 103,
    contact = x + value * 3.8
  return (
    <>
      <path
        d={
          'M' +
          contact +
          ' 103 C' +
          contact +
          ' 52 124 5 83 48 S47 165 103 174 Q' +
          contact +
          ' 187 ' +
          contact +
          ' 103Z'
        }
        fill="#2d333c"
        stroke="#9198a1"
        strokeWidth={2.5}
      />
      <path d="M100 52Q75 67 75 97 M90 141Q100 154 118 154" stroke="#17191e" strokeWidth={15} />
      <path d={'M' + contact + ' 103V201'} stroke="#b7bec8" strokeWidth={3} />
      <path d={'M141 103H' + contact} stroke={blue} strokeWidth={2.6} />
      <Hinge x={x} y={y} />
      <Arrow x={contact} y={121} dx={0} dy={65} />
      <Handle line={line} x={contact} y={y} change={change} read={(p) => (p.x - x) / 3.8} />
    </>
  )
}

function Support({ value, line, change }: Model) {
  const x = 75,
    load = x + value * 3.12
  return (
    <>
      <path d="M42 158H106 M24 105H298" stroke={outline} strokeWidth={3} />
      <path d="M75 107L50 155H100Z" fill={steel} stroke="#9ea5af" strokeWidth={2} />
      <rect x={24} y={96} width={272} height={13} rx={4} fill={steel} stroke={outline} />
      <path d={'M75 111V190 M' + load + ' 63V190'} stroke={outline} strokeDasharray="4 5" />
      <Hinge x={x} y={103} />
      <text x={x - 22} y={85} textAnchor="end" fill="#ccd0d7">
        支点
      </text>
      <rect
        x={load - 28}
        y={40}
        width={56}
        height={55}
        rx={10}
        fill="#373e47"
        stroke="#abb2b9"
        strokeWidth={2}
      />
      <Arrow x={load} y={79} dx={0} dy={80} />
      <Measure x={x} y={190} to={load} />
      <Handle line={line} x={load} y={67} change={change} read={(p) => (p.x - x) / 3.12} />
    </>
  )
}

export function Diagram(props: Model) {
  const { line, value } = props
  const m = mechanisms[line]
  const [force, dimension] = labels[line]
  const Drawing =
    line === '直线导轨'
      ? Rail
      : line === '滑轮牵引'
        ? Pulley
        : line === '凸轮传动'
          ? Cam
          : line === '人体支撑'
            ? Support
            : Lever
  return (
    <figure className={s.diagram}>
      <svg
        viewBox="0 0 340 220"
        role="img"
        aria-label={
          m.label +
          '结构示意，' +
          m.input +
          value +
          m.unit +
          '。金色箭头是' +
          force +
          '，蓝线是' +
          dimension +
          '。'
        }
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        fontSize={17}
      >
        <Drawing {...props} />
      </svg>
      <figcaption>
        <span>{force}</span>
        <span>{dimension}</span>
        <span>拖动金点</span>
      </figcaption>
    </figure>
  )
}

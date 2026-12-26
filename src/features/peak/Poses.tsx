import { useId, useState } from 'react'
import { ArrowRight, ChevronDown, CircleCheckBig, Focus, Timer, TriangleAlert } from 'lucide-react'
import { references } from '@/data'
import { plateSize, poseFrames } from '@/data/illustrations'
import { navigate, useApp } from '@/state'
import type { Pose } from '@/types'
import { Button, Card, Done, Gloss, Science, Segments, Title } from '@/ui'
import { Links } from './Links'
import { RoundTimer } from './RoundTimer'
import type { Cues } from './RoundTimer'
import { toggleCheck } from './records'
import s from './poses.module.css'

const parts = [
  { value: 'footing', label: '脚位' },
  { value: 'torso', label: '躯干' },
  { value: 'arms', label: '手臂' },
  { value: 'breath', label: '呼吸' },
  { value: 'transition', label: '衔接' },
] as const
const names = ['前展', '侧胸', '背展', '腹腿', '自选']
const timing: Record<string, Cues> = {
  'front-double-biceps': [
    ['站稳绷腿', 2],
    ['展开双臂', 2],
    ['定住换气', 6],
    ['转到侧面', 2],
    ['放松回正', 18],
  ],
  'side-chest': [
    ['转身摆腿', 3],
    ['握腕抬胸', 2],
    ['定住换气', 6],
    ['松手转背', 3],
    ['放松回正', 16],
  ],
  'back-double-biceps': [
    ['撤脚绷腿', 2],
    ['展臂', 2],
    ['定住换气', 6],
    ['收脚转正', 3],
    ['放松休息', 17],
  ],
  'abdominals-and-thighs': [
    ['伸腿', 2],
    ['举手', 2],
    ['展示换气', 6],
    ['松手收脚', 2],
    ['放松休息', 18],
  ],
  'favorite-classic-pose': [
    ['腹腿换步', 3],
    ['伸臂定向', 2],
    ['定住换气', 6],
    ['回正', 3],
    ['放松休息', 16],
  ],
}

function Drawing({ index, label }: { index: number; label?: string }) {
  const id = useId()
  const [x, width] = poseFrames[index]
  const { width: full, height } = plateSize
  return (
    <svg
      viewBox={[x, 0, width, height].join(' ')}
      preserveAspectRatio="xMidYMid meet"
      role={label ? 'img' : undefined}
      aria-hidden={!label}
      aria-label={label}
      className={s.drawing}
    >
      <defs>
        <clipPath id={id}>
          <rect x={x} y="0" width={width} height={height} />
        </clipPath>
      </defs>
      <image
        href={import.meta.env.BASE_URL + 'images/poses.webp'}
        width={full}
        height={height}
        clipPath={'url(#' + id + ')'}
      />
    </svg>
  )
}

function PoseCue({ pose }: { pose: Pose }) {
  const [part, setPart] = useState<(typeof parts)[number]['value']>('footing')
  return (
    <div className={s.part}>
      <Segments label="造型分解步骤" items={parts} value={part} onChange={setPart} />
      <div className={s.instruction} aria-live="polite">
        <Gloss>{pose[part]}</Gloss>
      </div>
    </div>
  )
}

function Corrections({ pose }: { pose: Pose }) {
  const [open, setOpen] = useState<number[]>([0])
  return (
    <Card className={s.corrections}>
      <Title icon={<Focus size={20} />}>常见错误与纠正</Title>
      {pose.errors.map(([mistake, change], i) => {
        const expanded = open.includes(i)
        return (
          <div key={mistake} className={s.error}>
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => {
                setOpen(expanded ? open.filter((item) => item !== i) : [...open, i])
              }}
            >
              <span>{mistake}</span>
              <ChevronDown size={18} />
            </button>
            {expanded && (
              <p>
                <CircleCheckBig size={17} />
                <span>
                  <Gloss>{change}</Gloss>
                </span>
              </p>
            )}
          </div>
        )
      })}
    </Card>
  )
}

function Practice({ pose }: { pose: Pose }) {
  const { day, brain } = useApp()
  const id = 'pose-' + pose.id
  const [rules, npc] = references['posing/front']
  return (
    <Card className={s.practice}>
      <Title icon={<Timer size={20} />}>单式排练</Title>
      {!brain.pause && (
        <>
          <p>
            <Gloss>{pose.drill}</Gloss>
          </p>
          <RoundTimer cues={timing[pose.id]} />
          <Done done={!!day.completed?.includes(id)} onClick={() => toggleCheck(day, id)}>
            当日已练习{pose.name}
          </Done>
        </>
      )}
      <p className={s.warning}>
        <TriangleAlert size={16} />
        {brain.pause ? '当日暂停排练，可先阅读动作分解。' : '若需憋气才能维持就放松。头晕或疼痛时停止练习。'}
      </p>
      <Science label="赛制与顺序">
        <p>
          这里按 IFBB 职业联盟男子古典健美预赛的个人展示顺序分解。五式合计最多 60
          秒，单式跟练的时间包含放松和休息。其他赛事以本场规程与主裁口令为准。
        </p>
        <Links
          items={[
            ['IFBB Pro 竞赛规则', rules],
            ['NPC 男子古典健美', npc],
          ]}
        />
      </Science>
    </Card>
  )
}

export default function Poses({ pose }: { pose: Pose }) {
  const { lib, day } = useApp()
  const index = lib.poses.findIndex((p) => p.id === pose.id)
  const next = lib.poses[(index + 1) % lib.poses.length]
  return (
    <>
      <div className={s.strip} role="group" aria-label="五项规定造型">
        {lib.poses.map((item, i) => (
          <button
            type="button"
            key={item.id}
            aria-label={item.name}
            aria-pressed={item.id === pose.id}
            onClick={() => navigate('peak', item.id)}
          >
            <Drawing index={i} />
            <span className={s.long}>{item.name}</span>
            <span className={s.short}>{names[i]}</span>
            {day.completed?.includes('pose-' + item.id) && (
              <CircleCheckBig className={s.complete} size={15} />
            )}
          </button>
        ))}
      </div>
      <Card className={s.feature}>
        <div className={s.picture}>
          <Drawing index={index} label={pose.name + '全身造型示意'} />
        </div>
        <div className={s.copy}>
          <div>
            <p className={s.en}>{pose.en}</p>
            <h2>{pose.name}</h2>
          </div>
          <p>
            <Gloss>{pose.simple}</Gloss>
          </p>
          <PoseCue key={pose.id} pose={pose} />
          <div className={s.next}>
            <span className="meta">
              第 {index + 1} / {lib.poses.length} 式
            </span>
            <Button variant="outline" onClick={() => navigate('peak', next.id)}>
              {index + 1 === lib.poses.length ? '回到首式' : '下一式'}
              <ArrowRight />
            </Button>
          </div>
        </div>
      </Card>
      <div className="grid2">
        <Practice key={pose.id} pose={pose} />
        <Corrections key={pose.id + '-errors'} pose={pose} />
      </div>
    </>
  )
}

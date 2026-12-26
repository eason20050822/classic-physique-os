import { useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  CircleCheck,
  CircleX,
  ClipboardList,
  Copy,
  Dumbbell,
  ExternalLink,
  Focus,
  HeartPulse,
  Link2,
  ListChecks,
  NotebookPen,
  Timer,
  Wind,
} from 'lucide-react'
import { sourcesFor } from '@/data'
import { equipmentForExercise } from '@/data/connections'
import { activityPicture } from '@/data/illustrations'
import { loadGuide } from '@/data/load-guides'
import { citation, modulesCN } from '@/data/sources'
import { navigate, notify, useApp } from '@/state'
import type { Exercise } from '@/types'
import { Button, Card, Field, Gloss, Modal, Photo, Science, Tag, Title } from '@/ui'
import { MuscleDetail } from './Atlas'
import { Curve, Favorite } from './Shared'
import { RestoredPlan, Swaps } from './Swaps'
import { replacements } from './replacement'
import s from './Detail.module.css'

type Props = { exercise: Exercise }

// These are the subjects actually pictured in the training contact sheet.
// Other movements get the relevant anatomical illustration instead.
const pictured = new Set(['press-01', 'lat-01', 'quad-03', 'draise-01', 'core-07'])

function Tools({ exercise: ex }: Props) {
  const [link, setLink] = useState('')
  const input = useRef<HTMLInputElement>(null)
  async function copy() {
    const url = new URL(window.location.href)
    url.search = ''
    url.username = ''
    url.password = ''
    url.hash = '/exercises/' + encodeURIComponent(ex.id)
    try {
      await navigator.clipboard.writeText(url.href)
      notify('动作链接已复制。')
    } catch {
      setLink(url.href)
    }
  }
  return (
    <div className={s.tools}>
      <Button variant="ghost" onClick={() => navigate('exercises')}>
        <ArrowLeft />
        动作列表
      </Button>
      <Favorite exercise={ex} />
      <Button variant="ghost" onClick={copy}>
        <Link2 />
        复制链接
      </Button>
      <Modal open={!!link} title="分享动作" onClose={() => setLink('')}>
        <div className="stack">
          <p>浏览器未允许写入剪贴板。选中下面的链接后，长按或按快捷键复制。</p>
          <Field label={ex.name}>
            <input type="text" readOnly value={link} ref={input} onFocus={(e) => e.currentTarget.select()} />
          </Field>
          <Button
            onClick={() => {
              input.current?.focus()
              input.current?.select()
            }}
          >
            <Copy />
            选中链接
          </Button>
        </div>
      </Modal>
    </div>
  )
}

function Teaching({ exercise: ex }: Props) {
  return (
    <Card className={s.teaching}>
      <Title icon={<ListChecks size={20} />}>动作教学</Title>
      <ol className={s.steps}>
        <li>
          <span>01</span>
          <div>
            <h3>准备与调节</h3>
            <p>
              <Gloss>{ex.setup}</Gloss>
            </p>
          </div>
        </li>
        <li>
          <span>02</span>
          <div>
            <h3>动作路径</h3>
            <p>
              <Gloss>{ex.motion}</Gloss>
            </p>
          </div>
        </li>
      </ol>
      <div className={s.rhythm}>
        <div>
          <h3>
            <Wind size={17} />
            呼吸与核心
          </h3>
          <p>
            <Gloss>{ex.breathing}</Gloss>
          </p>
        </div>
        <div>
          <h3>
            <Timer size={17} />
            动作节奏
          </h3>
          <p>
            <Gloss>{ex.tempo}</Gloss>
          </p>
        </div>
      </div>
      <Science label="进阶方法与停止标准">
        <Gloss>{ex.advanced}</Gloss>
      </Science>
    </Card>
  )
}

function Corrections({ exercise: ex }: Props) {
  return (
    <Card className={s.errors}>
      <Title icon={<ClipboardList size={19} />}>常见错误与纠正</Title>
      {ex.errors.map(([error, fix]) => (
        <div key={error} className={s.correction}>
          <p>
            <CircleX size={17} className="negative" />
            <span>
              <Gloss>{error}</Gloss>
            </span>
          </p>
          <p>
            <CircleCheck size={17} className="positive" />
            <span>
              <Gloss>{fix}</Gloss>
            </span>
          </p>
        </div>
      ))}
    </Card>
  )
}

function Mechanics({ exercise: ex }: Props) {
  return (
    <Card className={s.anatomy}>
      <Title icon={<Focus size={20} />}>发力与负荷</Title>
      <dl>
        <dt>主练区域</dt>
        <dd>
          <Gloss>{ex.region}</Gloss>
        </dd>
        <dt>协同肌群</dt>
        <dd>
          <Gloss>{ex.secondary.join('、')}</Gloss>
        </dd>
        <dt>关节提醒</dt>
        <dd>{ex.caution.join('、') || '无单独标记'}</dd>
      </dl>
      <div className={s.resistance}>
        <div className="between">
          <h3>阻力曲线</h3>
          <Tag>{ex.curve}</Tag>
        </div>
        <Curve curve={ex.curve} full />
      </div>
      <Science label="生物力学与古典形体">
        <h3>力矩与负荷</h3>
        <p>
          <Gloss>{ex.mechanics}</Gloss>
        </p>
        <h3>形体侧重</h3>
        <p>
          <Gloss>{ex.shape}</Gloss>
        </p>
      </Science>
    </Card>
  )
}

function Equipment({ exercise: ex }: Props) {
  const { lib } = useApp()
  const main = lib.machine[ex.equipment]
  const extras = equipmentForExercise(ex.id, lib)
  const load = loadGuide(ex)
  return (
    <Card className={s.equipment}>
      <Title icon={<Dumbbell size={20} />}>器械与记录</Title>
      <button className={s.machine} type="button" onClick={() => navigate('equipment', main.id)}>
        <span>
          <small>主器械 · {main.line}</small>
          <strong>{main.name}</strong>
        </span>
        <ArrowUpRight size={19} />
      </button>
      {extras.length > 0 && (
        <details className={s.supports}>
          <summary>
            辅助器械与可选配件（{extras.length}）<ChevronDown size={16} />
          </summary>
          {extras.map(({ machine, tip }) => (
            <div className={s.extra} key={machine.id}>
              <button type="button" onClick={() => navigate('equipment', machine.id)}>
                {machine.name}
                <ArrowUpRight size={16} />
              </button>
              <p>
                <Gloss>{tip}</Gloss>
              </p>
            </div>
          ))}
        </details>
      )}
      <div className={s.load}>
        <h3>
          {load.loadLabel}（kg）×{' '}
          {load.unit === '米' ? '距离（米）' : load.unit === '秒' ? '时长（秒）' : '次数'}
        </h3>
        <p>
          <Gloss>{load.note}</Gloss>
        </p>
      </div>
    </Card>
  )
}

function References({ exercise: ex }: Props) {
  const links = sourcesFor(ex.id).map(citation)
  const name = modulesCN['exercises/' + ex.id.split('-')[0]]
  return (
    <Card className={s.sources}>
      <details>
        <summary>
          <BookOpen size={18} />
          参考资料（{links.length}）<ChevronDown size={18} />
        </summary>
        <p className="meta">以下为「{name}」这一组动作的共同参考资料。</p>
        {links.map(({ name, label, href }) => (
          <a key={href} href={href} target="_blank" rel="noreferrer">
            <span>
              {name}
              <small>{label}</small>
            </span>
            <ExternalLink size={15} />
          </a>
        ))}
      </details>
    </Card>
  )
}

export function Detail({ exercise: ex }: Props) {
  const { brain, lib } = useApp()
  const options = replacements(ex, brain, lib)
  const { item, active, change } = options
  const swapRef = useRef<HTMLDivElement>(null)
  const sore = brain.soreJoints.filter((j) => ex.caution.includes(j))
  const pause = brain.pause || !!sore.length
  const unit = loadGuide(ex).unit
  return (
    <div className={'stack ' + s.page}>
      <Tools exercise={ex} />
      <Card className={s.intro}>
        <div className={s.art}>
          {pictured.has(ex.id) ? (
            <Photo index={activityPicture[ex.muscle]} label={ex.name + '训练场景参考'} />
          ) : (
            <MuscleDetail muscle={ex.muscle} />
          )}
        </div>
        <div className={s.heroTitle}>
          <p className={s.category}>
            {ex.muscle} · {ex.kind} · {ex.level}
          </p>
          <h2>{ex.name}</h2>
          <p className={s.english} lang="en">
            {ex.en}
          </p>
        </div>
        <div className={s.simple}>
          <p>
            <Gloss>{ex.simple}</Gloss>
          </p>
          {pause ? (
            <button className={s.warning} type="button" onClick={() => navigate('recovery')}>
              <HeartPulse size={17} />
              {brain.pause ? '今天暂停训练' : sore.join('、') + '有不适，暂停此动作'}，查看恢复
              <ArrowUpRight size={16} />
            </button>
          ) : item ? (
            <p className="meta">
              今日计划 · {item.sets} 组 × {item.minReps}
              {item.minReps !== item.maxReps && '–' + item.maxReps} {unit}
            </p>
          ) : !active ? (
            <p className="meta">今天是休息日，仅补录已完成的组。</p>
          ) : null}
        </div>
        <div className={s.actions}>
          <Button variant={pause || !active ? 'soft' : 'gold'} onClick={() => navigate('workout', ex.id)}>
            <NotebookPen />
            {pause || !active ? '补录已完成组' : '记录训练'}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              swapRef.current?.focus({ preventScroll: true })
              swapRef.current?.scrollIntoView({ block: 'start' })
            }}
          >
            <ArrowLeftRight />
            {item && active ? '替换动作' : '查看平替'}
          </Button>
        </div>
      </Card>
      {change && <RestoredPlan change={change} />}
      <div className={s.columns}>
        <div>
          <Teaching exercise={ex} />
          <Corrections exercise={ex} />
          <References exercise={ex} />
        </div>
        <div>
          <Mechanics exercise={ex} />
          <Equipment exercise={ex} />
          <div tabIndex={-1} ref={swapRef} className={s.target}>
            <Swaps exercise={ex} options={options} />
          </div>
        </div>
      </div>
    </div>
  )
}

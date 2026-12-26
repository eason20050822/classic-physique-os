import { useRef } from 'react'
import type { RefObject } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  DraftingCompass,
  Dumbbell,
  ExternalLink,
  HeartPulse,
  NotebookPen,
  ShieldCheck,
} from 'lucide-react'
import { sourcesFor } from '@/data'
import { exercisesForEquipment } from '@/data/connections'
import { citation } from '@/data/sources'
import { navigate, useApp } from '@/state'
import { categories } from '@/types'
import type { Equipment } from '@/types'
import { Button, Card, Gloss } from '@/ui'
import { hasModel } from './catalog'
import { EquipmentPhoto, Favorite } from './Shared'
import { EquipmentLab } from './ForceLab'
import { Adjustments, Checks, Notes } from './Setup'
import { Related } from './Related'
import s from './Detail.module.css'

const pictures: Record<string, number> = {
  'hammer-incline': 0,
  'lat-pulley': 1,
  'leg-press': 2,
  'leg-extension': 3,
  dumbbell: 4,
  bench: 4,
  rope: 5,
  belt: 6,
  strap: 6,
  wrap: 6,
  rack: 8,
  barbell: 8,
}

function Sources({ machine }: { machine: Equipment }) {
  const sources = sourcesFor(machine.id).map(citation)
  if (!sources.length) return null
  return (
    <Card className={s.references}>
      <details>
        <summary>
          <BookOpen size={18} />
          参考资料（{sources.length}）<ChevronDown size={18} />
        </summary>
        {sources.map(({ name, label, href }) => (
          <a key={href} href={href} target="_blank" rel="noreferrer">
            <span>
              {href === machine.source ? machine.name + ' · 器械资料' : name}
              <small>
                {href !== machine.source && '同组参考 · '}
                {label}
              </small>
            </span>
            <ExternalLink size={15} />
          </a>
        ))}
      </details>
    </Card>
  )
}

function jump(ref: RefObject<HTMLDivElement | null>) {
  ref.current?.focus({ preventScroll: true })
  ref.current?.scrollIntoView({ block: 'start' })
}

export function Detail({ machine }: { machine: Equipment }) {
  const { lib, brain } = useApp()
  const links = exercisesForEquipment(machine.id, lib)
  const total = links.direct.length + links.related.length
  const controls = useRef<HTMLDivElement>(null)
  const check = useRef<HTMLDivElement>(null)
  const notes = useRef<HTMLDivElement>(null)
  const movements = useRef<HTMLDivElement>(null)
  const art = pictures[machine.id]
  const lab = hasModel(machine)
  return (
    <div className={'stack ' + s.page}>
      <div className={s.toolbar}>
        <Button variant="ghost" onClick={() => navigate('equipment')}>
          <ArrowLeft />
          器械列表
        </Button>
        <Favorite machine={machine} />
        <Button variant="ghost" onClick={() => jump(notes)}>
          <NotebookPen />
          调档笔记
        </Button>
      </div>
      <Card className={s.hero}>
        <div className={s.art}>
          <EquipmentPhoto index={art ?? categories.indexOf(machine.category)} />
          <span>{art === undefined ? '分类示意' : '外观参考'}</span>
        </div>
        <div className={s.title}>
          <p>
            {machine.category} · {machine.line}
          </p>
          <h2>{machine.name}</h2>
          <p lang="en">{machine.en}</p>
        </div>
        <div className={s.simple}>
          <p>
            <Gloss>{machine.simple}</Gloss>
          </p>
          {brain.pause && (
            <button type="button" className={s.pause} onClick={() => navigate('recovery')}>
              <HeartPulse size={17} />
              今天暂停训练，查看恢复情况
              <ArrowUpRight size={16} />
            </button>
          )}
        </div>
        <div className={s.shortcuts}>
          <Button variant="gold" onClick={() => jump(check)}>
            <ClipboardCheck />
            调校检查
          </Button>
          <Button variant="outline" onClick={() => jump(controls)}>
            {lab ? (
              <>
                <DraftingCompass />
                力线实验
              </>
            ) : (
              <>
                <ShieldCheck />
                受力说明
              </>
            )}
          </Button>
          <Button variant="ghost" onClick={() => jump(movements)}>
            <Dumbbell />
            关联动作 {total}
          </Button>
        </div>
      </Card>
      <div className={s.columns}>
        <div className={s.left}>
          <Adjustments machine={machine} />
          <div tabIndex={-1} ref={check} className={s.anchor}>
            <Checks machine={machine} />
          </div>
          <div tabIndex={-1} ref={notes} className={s.anchor}>
            <Notes machine={machine} />
          </div>
          <Sources machine={machine} />
        </div>
        <div className={s.right}>
          <div tabIndex={-1} ref={controls} className={s.anchor}>
            <EquipmentLab machine={machine} />
          </div>
          <div tabIndex={-1} ref={movements} className={s.anchor}>
            <Related links={links} machine={machine} />
          </div>
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { ArrowUpRight, BookMarked, Check, Clock3, Dumbbell, ShieldAlert } from 'lucide-react'
import { normalizeQuery } from '@/lib/search'
import { useApp } from '@/state'
import type { Peri, Supplement, Tone } from '@/types'
import { Button, Card, Empty, Gloss, Modal, Science, Segments, Tag, Title } from '@/ui'
import { MealPhoto, Reference, SearchBox } from './shared'
import s from './nutrition.module.css'

export function Timing() {
  const { lib, brain } = useApp()
  const [window, setWindow] = useState<Peri['window']>('练前')
  const rows = lib.peri.filter((item) => item.window === window)
  return (
    <div className="stack">
      <Card className={s.guideHead}>
        <Title
          icon={<Dumbbell size={20} />}
          action={
            <Segments
              value={window}
              label="训练时段"
              items={(['练前', '练中', '练后'] as const).map((v) => ({ value: v, label: v }))}
              onChange={setWindow}
            />
          }
        >
          围训练营养
        </Title>
        <p className="meta">
          {brain.pause
            ? '今天先暂停训练。以下情境留到恢复后参考。'
            : brain.dayType === '休息'
              ? '今天是休息日，以下情境供训练日参考。'
              : '按你的训练时段和胃口挑一种吃法。示例计入全天餐量。'}
        </p>
      </Card>
      <div className={'grid2 ' + s.guideGrid}>
        {rows.map((item) => (
          <Card key={item.id} className={s.guideCard}>
            <div className={s.time}>
              <Clock3 size={16} />
              {item.timing}
            </div>
            <h3>{item.scenario}</h3>
            <p>
              <Gloss>{item.simple}</Gloss>
            </p>
            <p className={s.example}>
              <Gloss>{item.meal}</Gloss>
            </p>
            <Science>
              <p>
                <Gloss>{item.science}</Gloss>
              </p>
            </Science>
            <Reference href={item.source} />
          </Card>
        ))}
      </div>
      {!rows.length && <Empty>这个时段还没有可用示例。</Empty>}
    </div>
  )
}

const tiers = {
  1: { title: '一级 · 证据较足', tone: 'green' },
  2: { title: '二级 · 按需考虑', tone: 'gold' },
  3: { title: '三级 · 优先级低', tone: 'muted' },
} satisfies Record<Supplement['tier'], { title: string; tone: Tone }>

export function SupplementDetails({ item, close }: { item: Supplement; close: () => void }) {
  const tier = tiers[item.tier]
  return (
    <Modal open title={item.name} onClose={close}>
      <div className={s.supplementBody}>
        <Tag tone={tier.tone}>{tier.title}</Tag>
        <p>
          <Gloss>{item.simple}</Gloss>
        </p>
        <section>
          <h3 className={s.iconHeading}>
            <Check size={16} />
            用量参考
          </h3>
          <p>
            <Gloss>{item.dose}</Gloss>
          </p>
        </section>
        <section>
          <h3 className={s.iconHeading}>
            <Clock3 size={16} />
            什么时候用
          </h3>
          <p>
            <Gloss>{item.timing}</Gloss>
          </p>
        </section>
        <section className={s.caution}>
          <h3 className={s.iconHeading}>
            <ShieldAlert size={17} />
            留意这几点
          </h3>
          <p>
            <Gloss>{item.caution}</Gloss>
          </p>
        </section>
        <Science>
          <p>
            <Gloss>{item.evidence}</Gloss>
          </p>
        </Science>
        <Reference href={item.source} />
      </div>
    </Modal>
  )
}

export function Supplements() {
  const { lib } = useApp()
  const [item, setItem] = useState<Supplement>()
  const [query, update] = useState('')
  const [tier, change] = useState<'all' | '1' | '2' | '3'>('all')
  const list = lib.supplements.filter(
    (row) =>
      (tier === 'all' || String(row.tier) === tier) &&
      normalizeQuery(row.name + ' ' + row.id + ' ' + row.simple).includes(normalizeQuery(query)),
  )
  return (
    <div className="stack">
      <Card>
        <Title
          icon={<BookMarked size={20} />}
          sub="按具体用途和证据分级。点击查看用量、时间、注意事项和来源。"
        >
          补剂指南
        </Title>
        <div className={s.guideTools}>
          <SearchBox query={query} update={update} label="搜索补剂名称或使用场景" />
          <Segments
            value={tier}
            onChange={change}
            label="补剂分级"
            items={[
              { value: 'all', label: '全部' },
              { value: '1', label: '一级' },
              { value: '2', label: '二级' },
              { value: '3', label: '三级' },
            ]}
          />
        </div>
      </Card>
      <div className={'grid2 ' + s.guideGrid}>
        {list.map((row) => (
          <button type="button" key={row.id} className={'panel ' + s.supplement} onClick={() => setItem(row)}>
            <span className="between">
              <Tag tone={tiers[row.tier].tone}>{tiers[row.tier].title}</Tag>
              <ArrowUpRight size={18} />
            </span>
            <span className={s.supplementIntro}>
              {row.id === 'whey' && <MealPhoto index={7} />}
              <span>
                <strong>{row.name}</strong>
                <span>{row.simple}</span>
              </span>
            </span>
          </button>
        ))}
      </div>
      {!list.length && (
        <Empty
          action={
            <Button
              onClick={() => {
                update('')
                change('all')
              }}
            >
              清空筛选
            </Button>
          }
        >
          没有符合这些条件的补剂。
        </Empty>
      )}
      {item && <SupplementDetails item={item} close={() => setItem(undefined)} />}
    </div>
  )
}

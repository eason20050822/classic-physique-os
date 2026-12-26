import { useState } from 'react'
import { ArrowUpRight, ChevronDown, ChevronRight, Dumbbell, Link2, Search } from 'lucide-react'
import { equipmentForExercise } from '@/data/connections'
import type { exercisesForEquipment } from '@/data/connections'
import { normalizeQuery } from '@/lib/search'
import { navigate, useApp } from '@/state'
import type { Equipment, Exercise, Library } from '@/types'
import { Button, Card, Empty, Gloss, Segments, Title } from '@/ui'
import s from './Detail.module.css'

type Matches = ReturnType<typeof exercisesForEquipment>
type Role = 'direct' | 'related'

function pairings(items: Exercise[], role: Role, lib: Library) {
  const pairs = new Map<string, { machine: Equipment; names: string[] }>()
  for (const exercise of items) {
    const equipment =
      role === 'related'
        ? [lib.machine[exercise.equipment]]
        : equipmentForExercise(exercise.id, lib).map((row) => row.machine)
    for (const machine of equipment) {
      const prev = pairs.get(machine.id)
      if (prev) prev.names.push(exercise.name)
      else pairs.set(machine.id, { machine, names: [exercise.name] })
    }
  }
  return Array.from(pairs.values()).sort((a, b) => b.names.length - a.names.length)
}

function RelatedList({ items, role }: { items: Exercise[]; role: Role }) {
  const { lib, brain } = useApp()
  const [query, setQuery] = useState('')
  const [showAll, setShowAll] = useState(false)
  const today = new Set(brain.dayType === '休息' ? [] : brain.session.items.map((item) => item.exerciseId))
  const words = query.trim().split(/\s+/).map(normalizeQuery)
  const found = items
    .filter((ex) => {
      const name = normalizeQuery([ex.name, ex.en, ex.muscle, ex.region].join(' '))
      return words.every((word) => name.includes(word))
    })
    .sort((a, b) => Number(today.has(b.id)) - Number(today.has(a.id)))
  const visible = showAll ? found : found.slice(0, 5)
  const linked = pairings(found, role, lib)
  return (
    <>
      {items.length > 5 && (
        <div className={s.search}>
          <Search size={17} />
          <input
            type="search"
            aria-label="筛选关联动作"
            value={query}
            maxLength={90}
            placeholder="按动作名或肌群找"
            onChange={(e) => {
              setQuery(e.target.value)
              setShowAll(false)
            }}
          />
        </div>
      )}
      {visible.length > 0 ? (
        <ul className={s.moves}>
          {visible.map((ex) => (
            <li key={ex.id}>
              <button type="button" onClick={() => navigate('exercises', ex.id)}>
                <span>
                  <strong>{ex.name}</strong>
                  <small>
                    {ex.muscle} · {ex.level}
                    {role === 'related' && ' · 主器械为' + lib.machine[ex.equipment].name}
                    {today.has(ex.id) && <span className="gold"> · 今日计划</span>}
                    {brain.soreJoints.some((j) => ex.caution.includes(j)) && (
                      <span className="negative"> · 先暂停</span>
                    )}
                  </small>
                </span>
                <ArrowUpRight size={17} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty
          action={
            query ? (
              <Button onClick={() => setQuery('')}>清除关键词</Button>
            ) : (
              <Button onClick={() => navigate('exercises')}>查看动作库</Button>
            )
          }
        >
          {query ? '没有符合条件的动作。' : '当前没有关联动作。'}
        </Empty>
      )}
      {found.length > 5 && (
        <Button
          variant="ghost"
          className={s.showMore}
          aria-expanded={showAll}
          onClick={() => setShowAll(!showAll)}
        >
          {showAll ? '收起动作' : '查看全部 ' + found.length + ' 个动作'}
          <ChevronDown />
        </Button>
      )}
      {linked.length > 0 && (
        <details className={s.pairs}>
          <summary>
            <Link2 size={17} />
            {role === 'direct' ? '可选辅助器械与配件' : '搭配的主器械'}（{linked.length}）
            <ChevronDown size={17} />
          </summary>
          {linked.map(({ machine, names }) => (
            <button type="button" key={machine.id} onClick={() => navigate('equipment', machine.id)}>
              <span>
                {machine.name}
                <small>
                  {names[0]}
                  {names.length > 1 ? '等 ' + names.length + ' 个动作' : ''}
                </small>
              </span>
              <ChevronRight size={17} />
            </button>
          ))}
        </details>
      )}
    </>
  )
}

export function Related({ links, machine }: { links: Matches; machine: Equipment }) {
  const { direct, related, tip } = links
  const [role, setRole] = useState<Role>(direct.length ? 'direct' : 'related')
  const options: { value: Role; label: string }[] = [
    { value: 'direct', label: '主器械 ' + direct.length },
    { value: 'related', label: '辅助搭配 ' + related.length },
  ]
  return (
    <Card className={s.related}>
      <Title icon={<Dumbbell size={20} />}>关联动作</Title>
      <p>
        <Gloss>{machine.bias}</Gloss>
      </p>
      {tip && (
        <p className={s.tip}>
          <Gloss>{tip}</Gloss>
        </p>
      )}
      {direct.length > 0 && related.length > 0 ? (
        <Segments items={options} value={role} onChange={setRole} label="器械在动作中的作用" />
      ) : (
        <h3>
          {role === 'direct' ? '作为主器械' : '作为辅助或可选配件'} · {links[role].length}
        </h3>
      )}
      <RelatedList key={role} items={links[role]} role={role} />
    </Card>
  )
}

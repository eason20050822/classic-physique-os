import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ListFilter,
  NotebookPen,
  RotateCcw,
  Search,
  Star,
  X,
} from 'lucide-react'
import { navigate, useApp } from '@/state'
import { categories } from '@/types'
import { Button, Card, Empty } from '@/ui'
import { catalog, emptyFilters, findEquipment, groups, lines } from './catalog'
import type { Filters, Line } from './catalog'
import { EquipmentPhoto, Favorite } from './Shared'
import { Detail } from './Detail'
import { Explorer } from './ForceLab'
import s from './index.module.css'

const pageSize = 10

function FiltersBar({
  filters,
  change,
  reset,
  jump,
}: {
  filters: Filters
  change: (change: Partial<Filters>) => void
  reset: () => void
  jump: () => void
}) {
  const { profile, lib } = useApp()
  const field = useRef<HTMLInputElement>(null)
  const saved = lib.equipment.filter((item) => profile.favorites.includes(item.id)).length
  const notes = lib.equipment.filter((item) => profile.equipmentNotes?.[item.id]?.trim()).length
  return (
    <div className={s.controls} role="search" aria-label="检索器械">
      <div className={s.search}>
        <Search size={19} />
        <input
          ref={field}
          type="search"
          aria-label="搜索器械、动作或调法"
          maxLength={100}
          placeholder="搜名称或调法"
          value={filters.query}
          onChange={(e) => change({ query: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) jump()
          }}
        />
        {filters.query && (
          <button
            type="button"
            aria-label="清除搜索"
            onClick={() => {
              change({ query: '' })
              field.current?.focus()
            }}
          >
            <X size={17} />
          </button>
        )}
      </div>
      <select
        aria-label="按力线筛选"
        value={filters.line}
        onChange={(e) => change({ line: lines.find((line) => line === e.target.value) ?? '' })}
      >
        <option value="">全部力线</option>
        {lines.map((line) => (
          <option key={line}>{line}</option>
        ))}
      </select>
      <div className={s.switches}>
        <Button
          variant={filters.planned ? 'outline' : 'soft'}
          aria-pressed={filters.planned}
          onClick={() => change({ planned: !filters.planned })}
        >
          <CalendarDays />
          今日计划
        </Button>
        <Button
          variant={filters.saved ? 'outline' : 'soft'}
          aria-pressed={filters.saved}
          onClick={() => change({ saved: !filters.saved })}
        >
          <Star />
          收藏 <b>{saved}</b>
        </Button>
        <Button
          variant={filters.noted ? 'outline' : 'soft'}
          aria-pressed={filters.noted}
          onClick={() => change({ noted: !filters.noted })}
        >
          <NotebookPen />
          笔记 <b>{notes}</b>
        </Button>
        <Button
          variant="ghost"
          aria-label="重置筛选"
          title="重置筛选"
          className={s.reset}
          onClick={reset}
          disabled={!Object.values(filters).some(Boolean)}
        >
          <RotateCcw />
          <span>重置</span>
        </Button>
      </div>
    </div>
  )
}

function Groups({ filters, change }: { filters: Filters; change: (change: Partial<Filters>) => void }) {
  return (
    <div className={s.gallery} role="group" aria-label="器械分类">
      {groups.map((group) => {
        const name = group || '全部器械'
        return (
          <button
            type="button"
            key={name}
            aria-label={name}
            aria-pressed={filters.group === group}
            onClick={() => change({ group: filters.group === group ? '' : group })}
          >
            <EquipmentPhoto index={group ? categories.indexOf(group) : 7} />
            <span className={s.caption}>{name}</span>
            <span className={s.short}>{name === '自由重量与支撑' ? '重量与支撑' : name}</span>
          </button>
        )
      })}
    </div>
  )
}

function Pagination({ page, pages, go }: { page: number; pages: number; go: (page: number) => void }) {
  if (pages < 2) return null
  return (
    <div className={s.pagination}>
      <Button variant="ghost" disabled={page === 1} onClick={() => go(page - 1)}>
        <ChevronLeft />
        上一页
      </Button>
      <select aria-label="器械列表页码" value={page} onChange={(e) => go(Number(e.target.value))}>
        {Array.from({ length: pages }, (_, i) => (
          <option key={i} value={i + 1}>
            {i + 1} / {pages}
          </option>
        ))}
      </select>
      <Button variant="ghost" disabled={page === pages} onClick={() => go(page + 1)}>
        下一页
        <ChevronRight />
      </Button>
    </div>
  )
}

export default function EquipmentPage() {
  const { profile, lib, brain, param } = useApp()
  const [filters, setFilters] = useState(emptyFilters)
  const [line, setLine] = useState<Line>('弧形杠杆')
  const [page, setPage] = useState(1)
  const resultsRef = useRef<HTMLDivElement>(null)
  const prev = useRef<{ y: number; id: string } | null>(null)
  const index = useMemo(() => catalog(lib), [lib])
  const today = new Set(brain.dayType === '休息' ? [] : brain.session.items.map((item) => item.exerciseId))
  const results = findEquipment(index, filters, profile, today)
  const pages = Math.ceil(results.length / pageSize)
  const current = Math.min(page, Math.max(1, pages))
  const detail = Object.hasOwn(lib.machine, param) ? lib.machine[param] : undefined
  function change(update: Partial<Filters>) {
    setFilters((prev) => ({ ...prev, ...update }))
    setPage(1)
    if (update.line) setLine(update.line)
  }
  function reset() {
    change(emptyFilters)
  }
  function jump() {
    resultsRef.current?.focus({ preventScroll: true })
    resultsRef.current?.scrollIntoView({ block: 'start' })
  }
  function visit(id: string) {
    prev.current = { y: window.scrollY, id }
    navigate('equipment', id)
  }

  useEffect(() => {
    const last = prev.current
    if (detail || !last) return
    const handle = requestAnimationFrame(() => {
      const returnTo = document.getElementById('equipment-' + last.id)
      if (!returnTo) jump()
      else {
        window.scrollTo({ top: last.y, behavior: 'instant' })
        returnTo.focus({ preventScroll: true })
      }
    })
    return () => cancelAnimationFrame(handle)
  }, [detail])

  if (detail) return <Detail key={detail.id} machine={detail} />
  const start = (current - 1) * pageSize
  const empty =
    filters.saved && !lib.equipment.some((m) => profile.favorites.includes(m.id))
      ? '点亮器械名称旁的星标，就能在这里找到常用器械。'
      : filters.noted && !lib.equipment.some((m) => profile.equipmentNotes?.[m.id]?.trim())
        ? '打开器械详情，记下座椅档位或握距，下次可以直接取用。'
        : filters.planned && !today.size
          ? '这一天没有计划内动作，可以浏览全部器械。'
          : '没有匹配的器械。试试更短的关键词，或减少筛选条件。'
  return (
    <div className={'stack ' + s.page}>
      <FiltersBar filters={filters} change={change} reset={reset} jump={jump} />
      <Groups filters={filters} change={change} />
      <div className={s.columns}>
        <div ref={resultsRef} tabIndex={-1} className={s.results}>
          <Card className={s.directory}>
            <div className={s.heading}>
              <h2>
                <ListFilter size={19} />
                {filters.group || '器械索引'}
              </h2>
              <span role="status" aria-atomic="true">
                <b>{results.length}</b> 件器械
              </span>
            </div>
            {results.length ? (
              <>
                <ul>
                  {results
                    .slice(start, start + pageSize)
                    .map(({ machine, planned, support, count, note, hint }) => (
                      <li key={machine.id} className={s.entry}>
                        <Favorite machine={machine} compact />
                        <button
                          type="button"
                          id={'equipment-' + machine.id}
                          className={s.visit}
                          onClick={() => visit(machine.id)}
                        >
                          <span className={s.identity}>
                            <span className={s.name}>
                              <strong>{machine.name}</strong>
                              {note && <NotebookPen size={15} aria-label="有调档笔记" />}
                              {(planned || support) && <span>{planned ? '今日主用' : '今日可选'}</span>}
                            </span>
                            <span className={s.english} lang="en">
                              {machine.en}
                            </span>
                            {hint && <span className={s.hint}>匹配 · {hint}</span>}
                          </span>
                          <span className={s.attributes}>
                            <span>{machine.line}</span>
                            <small>{count} 个动作</small>
                          </span>
                          <ChevronRight size={17} className="muted" />
                        </button>
                      </li>
                    ))}
                </ul>
                <Pagination
                  page={current}
                  pages={pages}
                  go={(n) => {
                    setPage(n)
                    requestAnimationFrame(jump)
                  }}
                />
              </>
            ) : (
              <Empty
                action={
                  <Button onClick={reset}>
                    <RotateCcw />
                    重置筛选
                  </Button>
                }
              >
                {empty}
              </Empty>
            )}
          </Card>
        </div>
        <div className={s.experiment}>
          <Explorer line={line} setLine={setLine} />
        </div>
      </div>
    </div>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, ChevronLeft, ChevronRight, ListFilter, RotateCcw, Star } from 'lucide-react'
import { navigate, useApp } from '@/state'
import { Button, Card, Empty } from '@/ui'
import { Atlas } from './Atlas'
import { FilterPanel } from './Filters'
import { Detail } from './Detail'
import { Curve, Favorite } from './Shared'
import { catalog, findExercises, initialFilters } from './catalog'
import type { Filters } from './catalog'
import s from './index.module.css'

const pageSize = 12

function Pagination({ page, pages, go }: { page: number; pages: number; go: (n: number) => void }) {
  if (pages < 2) return null
  return (
    <div className={s.pagination}>
      <Button variant="ghost" onClick={() => go(page - 1)} disabled={page === 1}>
        <ChevronLeft />
        上一页
      </Button>
      <select aria-label="结果页码" value={page} onChange={(e) => go(Number(e.currentTarget.value))}>
        {Array.from({ length: pages }, (_, i) => (
          <option key={i} value={i + 1}>
            {i + 1} / {pages}
          </option>
        ))}
      </select>
      <Button variant="ghost" onClick={() => go(page + 1)} disabled={page === pages}>
        下一页
        <ChevronRight />
      </Button>
    </div>
  )
}

export default function Exercises() {
  const { lib, brain, profile, param } = useApp()
  const [filters, setFilters] = useState(initialFilters)
  const [page, setPage] = useState(1)
  const [expanded, setExpanded] = useState(false)
  const [mapOpen, setMapOpen] = useState(true)
  const resultsRef = useRef<HTMLDivElement>(null)
  const listPosition = useRef<{ y: number; id: string } | null>(null)
  const index = useMemo(() => catalog(lib), [lib])
  const favorites = new Set(profile.favorites.filter((id) => Object.hasOwn(lib.exercise, id)))
  const today = brain.dayType === '休息' ? [] : brain.session.items
  const results = findExercises(index, filters, favorites, today)
  const pages = Math.ceil(results.length / pageSize)
  const current = Math.min(page, Math.max(pages, 1))
  const detail = Object.hasOwn(lib.exercise, param) ? lib.exercise[param] : undefined

  function change(update: Partial<Filters>) {
    setFilters((prev) => ({ ...prev, ...update }))
    setPage(1)
    if (update.query || update.planned || update.saved) setMapOpen(false)
  }
  function reset() {
    setFilters(initialFilters)
    setPage(1)
    setExpanded(false)
    setMapOpen(true)
  }
  function jump() {
    resultsRef.current?.focus({ preventScroll: true })
    resultsRef.current?.scrollIntoView({ block: 'start' })
  }
  function visit(id: string) {
    listPosition.current = { y: window.scrollY, id }
    navigate('exercises', id)
  }

  useEffect(() => {
    // The shell resets scroll on every hash change. Restore the index after it
    // has rendered, including when the user used the browser's Back command.
    const saved = listPosition.current
    if (detail || !saved) return
    const frame = requestAnimationFrame(() => {
      window.scrollTo({ top: saved.y, behavior: 'instant' })
      const target = document.getElementById('exercise-' + saved.id) ?? resultsRef.current
      target?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [detail])

  if (detail) return <Detail key={detail.id} exercise={detail} />

  const emptyFavorites = filters.saved && !favorites.size
  const rest = filters.planned && !today.length
  return (
    <div className={s.layout}>
      <div className={s.atlas}>
        <Atlas
          muscle={filters.muscle}
          setMuscle={(muscle) => change({ muscle })}
          count={results.length}
          jump={jump}
          expanded={mapOpen}
          toggle={() => setMapOpen(!mapOpen)}
        />
      </div>
      <div className={s.directory}>
        <FilterPanel
          filters={filters}
          change={change}
          reset={reset}
          today={today.length}
          favorites={favorites.size}
          expanded={expanded}
          onToggle={() => {
            if (!expanded) setMapOpen(false)
            setExpanded(!expanded)
          }}
          count={results.length}
          jump={jump}
        />
        <div className={s.results} ref={resultsRef} tabIndex={-1}>
          <Card className={s.entries}>
            <div className={s.head}>
              <h2>
                <ListFilter size={19} />
                {filters.muscle ? filters.muscle + '动作' : '动作索引'}
              </h2>
              <span role="status" aria-live="polite" aria-atomic="true">
                <strong>{results.length}</strong> 个动作
              </span>
            </div>
            {!results.length ? (
              <Empty
                action={
                  <Button onClick={reset}>
                    <RotateCcw />
                    重置筛选
                  </Button>
                }
              >
                {emptyFavorites ? (
                  <>
                    点亮动作旁的 <Star size={16} className={s.emptyStar} /> 就能在这里找到它。
                  </>
                ) : rest ? (
                  '这一天没有计划内动作，可以浏览完整动作库。'
                ) : (
                  '没有符合全部条件的动作。试试更短的关键词，或移除一项筛选。'
                )}
              </Empty>
            ) : (
              <>
                <ul>
                  {results.slice((current - 1) * pageSize, current * pageSize).map((ex) => {
                    const planned = today.some((i) => i.exerciseId === ex.id)
                    const sore = brain.soreJoints.some((j) => ex.caution.includes(j))
                    return (
                      <li key={ex.id} className={s.entry}>
                        <Favorite exercise={ex} iconOnly />
                        <button
                          type="button"
                          className={s.open}
                          id={'exercise-' + ex.id}
                          onClick={() => visit(ex.id)}
                        >
                          <span className={s.identity}>
                            <span className={s.name}>
                              <strong>{ex.name}</strong>
                              {planned && <span>今日</span>}
                            </span>
                            <span className={s.brief}>
                              {ex.muscle} · {ex.kind} · {ex.level}
                              {sore && <span className="negative"> · 先暂停</span>}
                            </span>
                            {filters.region.trim() && <span className={s.brief}>{ex.region}</span>}
                            {/[a-z]/i.test(filters.query) && <span className={s.brief}>{ex.en}</span>}
                          </span>
                          <Curve curve={ex.curve} />
                          <ChevronRight size={17} className="muted" />
                        </button>
                      </li>
                    )
                  })}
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
            )}
          </Card>
          {results.length > 4 && (
            <Button
              variant="ghost"
              className={s.toTop}
              onClick={() => window.scrollTo({ top: 0, behavior: 'instant' })}
            >
              <ArrowUp />
              返回筛选
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

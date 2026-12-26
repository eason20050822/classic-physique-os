import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, Search as Glass } from 'lucide-react'
import { searchCatalog } from '@/lib/search'
import { navigate, useApp } from '@/state'
import { Button, Modal, Tag } from '@/ui'
import type { Route } from '@/types'
import { nav } from './navigation'
import s from './tools.module.css'
export default function Search({ close }: { close: () => void }) {
  const { lib } = useApp()
  const [q, set] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [index, point] = useState(0)
  const hits = useMemo(() => {
    const keyword = q.trim()
    const sections = (Object.keys(nav) as Route[]).filter(
      (k) => keyword && (nav[k][0].includes(keyword) || k.startsWith(keyword.toLowerCase())),
    )
    return [
      ...sections.map((route) => ({
        type: '功能',
        name: nav[route][0],
        brief: '打开页面',
        route,
        param: '',
      })),
      ...searchCatalog(lib, q),
    ]
  }, [lib, q])
  useEffect(() => {
    const t = requestAnimationFrame(() => input.current?.focus())
    return () => cancelAnimationFrame(t)
  }, [])
  function open(i: number) {
    const match = hits[i]
    if (match) {
      close()
      navigate(match.route, match.param)
    }
  }
  function change(value: string) {
    set(value)
    point(0)
    if (list.current) list.current.scrollTop = 0
  }
  function move(dir: number) {
    if (!hits.length) return
    const next = (index + dir + hits.length) % hits.length
    point(next)
    list.current?.children[next]?.scrollIntoView({ block: 'nearest' })
  }
  return (
    <Modal open title="全站搜索" onClose={close}>
      <div className="stack" data-no-terms="">
        <div className={s.search}>
          <Glass size={19} />
          <input
            ref={input}
            type="search"
            aria-label="检索关键词"
            placeholder="搜动作、器械、食材、术语或页面"
            maxLength={90}
            value={q}
            onChange={(e) => change(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              if (e.key === 'Enter') {
                e.preventDefault()
                open(index)
              }
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                move(e.key === 'ArrowDown' ? 1 : -1)
              }
            }}
          />
        </div>
        {!q.trim() ? (
          <>
            <small>试试这些</small>
            <div className="row">
              {['上斜卧推', '背阔', '哈克深蹲', '鸡胸', 'RIR', '真空腹', 'PPL', '咖啡因'].map((k) => (
                <Button
                  key={k}
                  className="small"
                  onClick={() => {
                    change(k)
                    input.current?.focus()
                  }}
                >
                  {k}
                </Button>
              ))}
            </div>
            <small>可用空格组合条件，例如「背阔 绳索」。按 ↑ ↓ 选择，回车打开。</small>
          </>
        ) : hits.length ? (
          <div className={s.hits} ref={list}>
            {hits.map((h, i) => (
              <button
                key={h.type + h.route + h.param}
                data-chosen={i === index}
                onPointerMove={() => point(i)}
                onClick={() => open(i)}
              >
                <Tag>{h.type}</Tag>
                <span>
                  <b>{h.name}</b>
                  <small>{h.brief}</small>
                </span>
                <ArrowUpRight size={17} />
              </button>
            ))}
          </div>
        ) : (
          <p className="muted">没找到相关内容。缩短关键词，或试试肌群名称。</p>
        )}
      </div>
    </Modal>
  )
}

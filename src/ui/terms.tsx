import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { clamp } from '@/lib/time'
import { topDialog } from './dialogStack'
import './terms.css'
import { dictionary, regex, canonical } from '@/data/dictionary'
export { dictionary }
export function Term({ children }: { children: string }) {
  const word = canonical(children)
  return word ? (
    <span tabIndex={0} className="term-mark" data-word={word} aria-description={dictionary[word]}>
      {children}
    </span>
  ) : (
    <>{children}</>
  )
}
export function Gloss({ children }: { children: string }) {
  return <>{children.split(regex).map((v, i) => (canonical(v) ? <Term key={i}>{v}</Term> : v))}</>
}
function wordAt(e: MouseEvent) {
  const target = e.target
  if (
    !(target instanceof Element) ||
    target.closest('select,textarea,input,svg,[data-no-terms]') ||
    (e.type === 'click' && target.closest('a,button')) ||
    !target.closest('[data-terms]')
  )
    return
  const mark = target.closest<HTMLElement>('[data-word]')
  if (mark) return { word: mark.dataset.word!, rect: mark.getBoundingClientRect() }
  const doc = document as Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null }
  const pos = document.caretPositionFromPoint?.(e.clientX, e.clientY)
  const old = pos ? null : doc.caretRangeFromPoint?.(e.clientX, e.clientY)
  const node = pos?.offsetNode ?? old?.startContainer,
    idx = pos?.offset ?? old?.startOffset
  if (!node || idx === undefined || node.nodeType !== 3 || !target.contains(node)) return
  for (const match of (node.textContent ?? '').matchAll(regex)) {
    const from = match.index,
      to = from + match[0].length
    if (idx < from || idx > to) continue
    const range = new Range()
    range.setStart(node, from)
    range.setEnd(node, to)
    for (const rect of range.getClientRects())
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      )
        return { word: canonical(match[0])!, rect }
  }
}
type Hint = { word: string; rect: DOMRect }
export function GlossLayer() {
  const [hint, setHint] = useState<Hint>()
  useEffect(() => {
    let timer = 0
    const clear = () => {
      clearTimeout(timer)
      setHint(undefined)
    }
    const show = (e: MouseEvent) => {
      clearTimeout(timer)
      if ((e.target as Element)?.closest?.('.hint-bubble')) return
      const next = wordAt(e)
      if (e.type === 'click') setHint(next)
      else
        timer = window.setTimeout(
          () =>
            setHint((prev) =>
              prev && next && prev.word === next.word && prev.rect.top === next.rect.top ? prev : next,
            ),
          next ? 155 : 180,
        )
    }
    const focus = (e: FocusEvent) => {
      clearTimeout(timer)
      const mark = e.target as HTMLElement
      if (mark?.dataset?.word) setHint({ word: mark.dataset.word, rect: mark.getBoundingClientRect() })
      else clear()
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (topDialog()?.querySelector('.hint-bubble')) e.preventDefault()
      clear()
    }
    const scroll = (e: Event) => {
      if (e.target instanceof Element && e.target.closest('.hint-bubble')) return
      clear()
    }
    window.addEventListener('resize', clear)
    window.addEventListener('hashchange', clear)
    document.addEventListener('mousemove', show)
    document.addEventListener('click', show, true)
    document.addEventListener('focusin', focus)
    document.addEventListener('scroll', scroll, true)
    document.addEventListener('keydown', esc)
    return () => {
      clear()
      document.removeEventListener('mousemove', show)
      document.removeEventListener('click', show, true)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('scroll', scroll, true)
      window.removeEventListener('resize', clear)
      window.removeEventListener('hashchange', clear)
      document.removeEventListener('keydown', esc)
    }
  }, [])
  if (!hint) return null
  const { word, rect } = hint
  const width = Math.min(innerWidth - 24, 300)
  const below = innerHeight - rect.bottom - 20
  const above = rect.top - 20
  const down = below >= 180 || below >= above
  const top = down ? { top: rect.bottom + 8 } : { bottom: innerHeight - rect.top + 8 }
  const maxHeight = Math.max(0, down ? below : above)
  const root = topDialog() ?? document.body
  return createPortal(
    <aside
      className="hint-bubble"
      role="tooltip"
      style={{
        ...top,
        width,
        maxHeight,
        left: clamp(rect.x + rect.width / 2 - width / 2, 12, innerWidth - width - 12),
      }}
      onClick={() => setHint(undefined)}
    >
      <strong>{word}</strong>
      <p>{dictionary[word]}</p>
    </aside>,
    root,
  )
}

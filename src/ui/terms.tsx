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
      if ((e.target as Element)?.closest?.('.hint-bubble')) return
      const next = wordAt(e)
      clearTimeout(timer)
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
      const mark = e.target as HTMLElement
      if (mark?.dataset?.word) setHint({ word: mark.dataset.word, rect: mark.getBoundingClientRect() })
      else clear()
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') clear()
    }
    document.addEventListener('mousemove', show)
    document.addEventListener('click', show, true)
    document.addEventListener('focusin', focus)
    document.addEventListener('scroll', clear, true)
    document.addEventListener('keydown', esc)
    return () => {
      clear()
      document.removeEventListener('mousemove', show)
      document.removeEventListener('click', show, true)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('scroll', clear, true)
      document.removeEventListener('keydown', esc)
    }
  }, [])
  if (!hint) return null
  const { word, rect } = hint
  const width = Math.min(innerWidth - 24, 300)
  const top =
    rect.bottom + 156 < innerHeight ? { top: rect.bottom + 8 } : { bottom: innerHeight - rect.top + 8 }
  const root = topDialog() ?? document.body
  return createPortal(
    <aside
      className="hint-bubble"
      role="tooltip"
      style={{ ...top, width, left: clamp(rect.x + rect.width / 2 - width / 2, 12, innerWidth - width - 12) }}
      onClick={() => setHint(undefined)}
    >
      <strong>{word}</strong>
      <p>{dictionary[word]}</p>
    </aside>,
    root,
  )
}

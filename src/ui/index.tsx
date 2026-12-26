import { useLayoutEffect, useId, useRef, useState } from 'react'
import type { ButtonHTMLAttributes, ReactNode, CSSProperties, InputHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, FlaskConical, X } from 'lucide-react'
import type { Advice, Tone } from '@/types'
import { navigate, useApp } from '@/state'
import { clamp } from '@/lib/time'
import { Gloss } from './terms'
import { showDialog } from './dialogStack'
export { Gloss, Term, GlossLayer } from './terms'
export function Card({
  children,
  className = '',
  style,
}: {
  children: ReactNode
  className?: string
  style?: CSSProperties
}) {
  return (
    <section className={'panel ' + className} style={style}>
      {children}
    </section>
  )
}
export function Title({
  children,
  action,
  icon,
  sub,
}: {
  children: ReactNode
  action?: ReactNode
  icon?: ReactNode
  sub?: ReactNode
}) {
  return (
    <div className="block-title">
      <div>
        <h2>
          {icon}
          {children}
        </h2>
        {sub && <p className="meta">{sub}</p>}
      </div>
      {action}
    </div>
  )
}
export function Button({
  variant = 'soft',
  className = '',
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'gold' | 'soft' | 'ghost' | 'danger' | 'outline' }) {
  return <button type={type} className={'btn btn-' + variant + ' ' + className} {...props} />
}
export function Tag({ children, tone = 'gold' }: { children: ReactNode; tone?: Tone }) {
  return <span className={'flag tone-' + tone}>{children}</span>
}
export function Progress({
  value,
  max = 100,
  tone = 'gold',
  label,
}: {
  value: number
  max?: number
  tone?: Tone
  label: string
}) {
  const width = max > 0 ? clamp((value * 100) / max, 0, 100) : 0
  return (
    <div
      className={'meter tone-' + tone}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuenow={Math.round(width)}
      aria-valuemax={100}
    >
      <i style={{ width: width + '%' }} />
    </div>
  )
}
export function Science({ children, label = '专业依据' }: { children: ReactNode; label?: ReactNode }) {
  const { pro } = useApp()
  return (
    <ScientificNote key={Number(pro)} initial={pro} label={label}>
      {children}
    </ScientificNote>
  )
}
function ScientificNote({
  initial,
  label,
  children,
}: {
  initial: boolean
  label: ReactNode
  children: ReactNode
}) {
  const [isOpen, setOpen] = useState(initial)
  return (
    <div className="science">
      <button type="button" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>
        <FlaskConical size={15} />
        {label}
        <ChevronDown size={14} />
      </button>
      {isOpen && <div className="science-body">{children}</div>}
    </div>
  )
}
export function Insight({ advice, link = false }: { advice: Advice; link?: boolean }) {
  const { tone, title, simple, science, to } = advice
  return (
    <article className={'insight tone-' + tone}>
      <div className="between">
        <h3>{title}</h3>
        {link && to && (
          <Button className="small" variant="ghost" onClick={() => navigate(to)}>
            查看
          </Button>
        )}
      </div>
      <p>
        <Gloss>{simple}</Gloss>
      </p>
      <Science>
        <Gloss>{science}</Gloss>
      </Science>
    </article>
  )
}
export function Segments<T extends string>({
  value,
  items,
  onChange,
  label,
}: {
  value: T
  items: ReadonlyArray<{ value: T; label: ReactNode }>
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {items.map((i) => (
        <button
          type="button"
          key={i.value}
          aria-pressed={value === i.value}
          onClick={() => onChange(i.value)}
        >
          {i.label}
        </button>
      ))}
    </div>
  )
}
export function Field({
  label,
  children,
  hint,
}: {
  label: ReactNode
  children: ReactNode
  hint?: ReactNode
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  )
}
export function Num({
  label,
  value,
  onChange,
  unit,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'type'> & {
  label: string
  value: number | undefined
  unit?: string
  onChange: (n: number | undefined) => void
}) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {unit && ' (' + unit + ')'}
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        step="any"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.valueAsNumber)}
        {...props}
      />
    </div>
  )
}
export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
  wide?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  useLayoutEffect(() => {
    const el = dialog.current
    if (!el || !open) return
    return showDialog(el)
  }, [open])
  if (!open) return null
  return createPortal(
    <dialog
      data-terms=""
      className={'modal' + (wide ? ' wide' : '')}
      ref={dialog}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div>
        <header>
          <h2 id={id}>{title}</h2>
          <Button variant="ghost" className="square" aria-label="关闭" onClick={onClose}>
            <X size={20} />
          </Button>
        </header>
        <div className="modal-inner">{children}</div>
      </div>
    </dialog>,
    document.body,
  )
}
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <p>{children}</p>
      {action}
    </div>
  )
}
export function Done({
  done,
  children,
  onClick,
}: {
  done: boolean
  children: ReactNode
  onClick: () => void
}) {
  return (
    <button type="button" className="done-toggle" aria-pressed={done} onClick={onClick}>
      <span>{done && <Check size={15} />}</span>
      {children}
    </button>
  )
}
export function Photo({
  index,
  className = '',
  label = '',
}: {
  index: number
  className?: string
  label?: string
}) {
  return (
    <div
      className={'sport-photo ' + className}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={!label}
      style={{
        backgroundImage: 'url(' + import.meta.env.BASE_URL + 'images/training.webp)',
        backgroundPosition: (index % 3) * 50 + '% ' + Math.floor(index / 3) * 50 + '%',
      }}
    />
  )
}

import { ArrowUpRight } from 'lucide-react'
import s from './peak.module.css'

export function Links({ items }: { items: [string, string][] }) {
  return (
    <div className={s.links}>
      {items.map(([name, href]) => (
        <a key={href} href={href} target="_blank" rel="noreferrer">
          {name}
          <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      ))}
    </div>
  )
}

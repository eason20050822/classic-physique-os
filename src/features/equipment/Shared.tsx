import { Star } from 'lucide-react'
import { editProfile, notify, useApp } from '@/state'
import type { Equipment } from '@/types'
import { Button } from '@/ui'
import s from './index.module.css'

export function Favorite({ machine, compact = false }: { machine: Equipment; compact?: boolean }) {
  const { profile } = useApp()
  const selected = profile.favorites.includes(machine.id)
  const action = selected ? '取消收藏' : '收藏'
  function toggle() {
    if (
      editProfile((draft) => {
        if (selected) draft.favorites = draft.favorites.filter((id) => id !== machine.id)
        else draft.favorites.push(machine.id)
      })
    )
      notify((selected ? '已取消收藏' : '已收藏') + '「' + machine.name + '」')
  }
  return (
    <Button
      variant="ghost"
      className={compact ? s.iconStar : s.favorite}
      aria-label={action + machine.name}
      title={action}
      aria-pressed={selected}
      onClick={toggle}
    >
      <Star fill={selected ? 'currentColor' : 'none'} />
      {!compact && (selected ? '已收藏' : '收藏')}
    </Button>
  )
}

export function EquipmentPhoto({ index }: { index: number }) {
  return (
    <span
      aria-hidden="true"
      className={s.photo}
      style={{
        backgroundImage: 'url(' + import.meta.env.BASE_URL + 'images/equipment.webp)',
        backgroundPosition: (index % 3) * 50 + '% ' + Math.floor(index / 3) * 50 + '%',
      }}
    />
  )
}

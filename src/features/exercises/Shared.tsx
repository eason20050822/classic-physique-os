import { Pause, Settings2, Star } from 'lucide-react'
import { editProfile, notify, useApp } from '@/state'
import type { Exercise } from '@/types'
import { Button } from '@/ui'
import s from './index.module.css'

export function Favorite({ exercise, iconOnly = false }: { exercise: Exercise; iconOnly?: boolean }) {
  const { profile } = useApp()
  const saved = profile.favorites.includes(exercise.id)
  const label = saved ? '取消收藏' : '收藏'
  function toggle() {
    if (
      editProfile((draft) => {
        if (saved) draft.favorites = draft.favorites.filter((id) => id !== exercise.id)
        else draft.favorites.push(exercise.id)
      })
    )
      notify(saved ? '已取消收藏「' + exercise.name + '」' : '已收藏「' + exercise.name + '」')
  }
  return (
    <Button
      variant="ghost"
      className={iconOnly ? s.star : s.save}
      aria-label={label + exercise.name}
      title={label}
      aria-pressed={saved}
      onClick={toggle}
    >
      <Star fill={saved ? 'currentColor' : 'none'} />
      {!iconOnly && (saved ? '已收藏' : '收藏')}
    </Button>
  )
}

// Positions only. The catalog contains descriptive curve types, not measured
// torque, so segment height never encodes a numerical load.
const stages = ['伸展位', '中段', '缩短位']
export function Curve({ curve, full = false }: { curve: Exercise['curve']; full?: boolean }) {
  const varied = curve === '随器械变化'
  const hold = curve === '等长'
  const Icon = varied ? Settings2 : Pause
  if (varied || hold)
    return (
      <span className={full ? s.special : s.curve}>
        <Icon size={full ? 20 : 16} />
        {full
          ? varied
            ? '阻力分布取决于使用的机型与调节位置。'
            : '关注主练部位的稳定控制，按动作要求记录。'
          : curve}
      </span>
    )
  return (
    <span className={full ? s.band : s.curve}>
      <span className={s.phases} aria-hidden={!full}>
        {stages.map((label) => (
          <span key={label} data-on={label === curve || curve === '相对均匀'}>
            {full && label}
          </span>
        ))}
      </span>
      {!full && curve}
    </span>
  )
}

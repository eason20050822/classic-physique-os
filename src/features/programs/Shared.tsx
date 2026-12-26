import type { ReactNode } from 'react'
import type { Session } from '@/types'
import { Button, Modal } from '@/ui'
import styles from './programs.module.css'

export function DayStrip({
  days,
  selected,
  onPick,
  current,
}: {
  days: Session[]
  selected: number
  onPick: (index: number) => void
  current?: number
}) {
  return (
    <div
      className={styles.dayStrip}
      role="group"
      aria-label="循环日程"
      style={{ gridTemplateColumns: 'repeat(' + Math.min(days.length, 7) + ', minmax(0, 1fr))' }}
    >
      {days.map((day, i) => (
        <button
          type="button"
          key={i}
          onClick={() => onPick(i)}
          title={day.name}
          aria-pressed={selected === i}
          aria-current={current === i ? 'step' : undefined}
          aria-label={'第 ' + (i + 1) + ' 天，' + day.name + (current === i ? '，当天' : '')}
          data-rest={day.type === '休息'}
        >
          <b>{String(i + 1).padStart(2, '0')}</b>
          {day.type}
        </button>
      ))}
    </div>
  )
}

export type Confirmation = {
  title: string
  message: ReactNode
  action: string
  accept: () => void
}

export function Confirm({ request, onClose }: { request: Confirmation; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={request.title}>
      <div className="stack">
        <p>{request.message}</p>
        <div className={styles.dialogActions}>
          <Button onClick={onClose}>取消</Button>
          <Button
            variant="danger"
            onClick={() => {
              onClose()
              request.accept()
            }}
          >
            {request.action}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

import { useState } from 'react'
import { ImageOff, ImagePlus, Pencil } from 'lucide-react'
import { views } from '@/types'
import type { CheckIn } from '@/types'
import { Button, Modal, Segments } from '@/ui'
import type { Angle, OpenEditor, RecordDay } from './records'
import s from './checkin.module.css'

export function Portrait({ source, label = '' }: { source?: string; label?: string }) {
  const [broken, setBroken] = useState(false)
  const tile = source?.match(/^demo-([1-4])-([1-4])$/)
  if (tile) {
    const x = ((Number(tile[2]) - 1) * 100) / 3
    const y = ((Number(tile[1]) - 1) * 100) / 3
    return (
      <span
        className={s.portrait}
        role={label ? 'img' : undefined}
        aria-label={label || undefined}
        aria-hidden={!label}
        style={{
          backgroundImage: 'url(' + import.meta.env.BASE_URL + 'images/checkins.webp)',
          backgroundPosition: x + '% ' + y + '%',
        }}
      />
    )
  }
  if (!source?.startsWith('data:image/')) {
    return (
      <span className={s.portrait} aria-hidden="true">
        <ImagePlus size={21} />
      </span>
    )
  }
  return (
    <span className={s.portrait}>
      <img
        src={source}
        alt={label}
        draggable={false}
        decoding="async"
        hidden={broken}
        onLoad={() => setBroken(false)}
        onError={() => setBroken(true)}
      />
      {broken && <ImageOff aria-label="照片无法显示" size={22} />}
    </span>
  )
}

export function Angles({
  selected,
  onChange,
  photos,
  fallback,
  editing,
  disabled,
}: {
  selected: Angle
  onChange: (angle: Angle) => void
  photos: CheckIn['photos']
  fallback?: CheckIn['photos']
  editing?: boolean
  disabled?: boolean
}) {
  return (
    <div className={s.angles + (editing ? ' ' + s.editAngles : '')} role="group" aria-label="选择拍摄角度">
      {views.map((angle) => (
        <button
          key={angle}
          type="button"
          disabled={disabled}
          aria-pressed={angle === selected}
          onClick={() => onChange(angle)}
          aria-label={angle}
        >
          <Portrait source={photos[angle] ?? fallback?.[angle]} />
          <span>{angle}</span>
        </button>
      ))}
    </div>
  )
}

export function Preview({
  record,
  initial,
  edit,
  close,
}: {
  record: RecordDay
  initial: Angle
  edit: OpenEditor
  close: () => void
}) {
  const [angle, choose] = useState(initial)
  const image = record.checkIn.photos[angle]
  return (
    <Modal title={record.date + ' · ' + angle} open wide onClose={close}>
      <div className={s.preview}>
        <div className={s.large}>
          <Portrait source={image} label={record.date + ' ' + angle + '形体照'} />
          {!image && <span className="muted">这天没有{angle}照片</span>}
        </div>
        <Segments
          label="预览角度"
          items={views.map((value) => ({ value, label: value }))}
          value={angle}
          onChange={choose}
        />
        <Button variant="outline" onClick={() => edit(record.date, angle)}>
          <Pencil />
          编辑这天的记录
        </Button>
      </div>
    </Modal>
  )
}

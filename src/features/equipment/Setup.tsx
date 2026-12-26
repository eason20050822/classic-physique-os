import { useId, useState } from 'react'
import {
  Check,
  CircleCheck,
  ClipboardCheck,
  NotebookPen,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import { editProfile, notify, useApp } from '@/state'
import type { Equipment } from '@/types'
import { Button, Card, Gloss, Modal, Progress, Title } from '@/ui'
import s from './Detail.module.css'

type Props = { machine: Equipment }

export function Adjustments({ machine }: Props) {
  return (
    <Card className={s.adjust}>
      <Title icon={<SlidersHorizontal size={20} />}>调校指南</Title>
      <div className={s.step}>
        <span>01</span>
        <div>
          <h3>按身材调节</h3>
          <p>
            <Gloss>{machine.fit}</Gloss>
          </p>
        </div>
      </div>
      <div className={s.step}>
        <span>02</span>
        <div>
          <h3>调整与适配</h3>
          <p>
            <Gloss>{machine.modifications}</Gloss>
          </p>
        </div>
      </div>
      <div className={s.safety}>
        <h3>
          <ShieldAlert size={18} />
          安全提醒
        </h3>
        <p>
          <Gloss>{machine.safety}</Gloss>
        </p>
      </div>
    </Card>
  )
}

export function Checks({ machine }: Props) {
  const [checked, setChecked] = useState<number[]>([])
  const total = machine.checks.length
  const done = checked.length === total
  return (
    <Card className={s.checks}>
      <Title
        icon={<ClipboardCheck size={20} />}
        sub="仅本次勾选，离开详情后重置。"
        action={
          <span className={done ? 'positive' : 'gold'} role="status" aria-atomic="true">
            {done && <CircleCheck size={18} />} {checked.length} / {total}
          </span>
        }
      >
        使用前检查
      </Title>
      <Progress label="本次器械检查进度" value={checked.length} max={total} tone={done ? 'green' : 'gold'} />
      <div className={s.items}>
        {machine.checks.map((item, index) => (
          <label key={item}>
            <input
              type="checkbox"
              checked={checked.includes(index)}
              onChange={(e) => {
                const on = e.target.checked
                setChecked((prev) => (on ? [...prev, index] : prev.filter((id) => id !== index)))
              }}
            />
            <span aria-hidden="true">
              <Check size={16} />
            </span>
            <span>{item}</span>
          </label>
        ))}
      </div>
      {done && (
        <p className="positive" role="status">
          本次检查已完成。
        </p>
      )}
    </Card>
  )
}

export function Notes({ machine }: Props) {
  const { profile } = useApp()
  const saved = profile.equipmentNotes?.[machine.id] ?? ''
  const [draft, setDraft] = useState<string>()
  const [confirm, setConfirm] = useState(false)
  const text = draft ?? saved
  const dirty = text !== saved
  const id = useId()
  const placeholder =
    machine.category === '护具与配件'
      ? '记下尺寸、松紧和接触位置'
      : machine.category === '滑轮与握把'
        ? '记下握把款式、滑轮高度或站位'
        : machine.category === '自由重量与支撑'
          ? '记下支点、握距或脚位'
          : '记下机位、座椅档位或起始位置'
  function save() {
    const trimmed = text.trim()
    if (!trimmed || trimmed.length > 500) return
    if (
      editProfile((p) => {
        p.equipmentNotes ??= {}
        p.equipmentNotes[machine.id] = trimmed
      })
    ) {
      setDraft(undefined)
      notify('已保存「' + machine.name + '」的调档笔记')
    }
  }
  function remove() {
    if (
      editProfile((p) => {
        if (p.equipmentNotes) delete p.equipmentNotes[machine.id]
      })
    ) {
      setDraft(undefined)
      setConfirm(false)
      notify('已删除「' + machine.name + '」的调档笔记')
    }
  }
  return (
    <Card className={s.notes}>
      <Title icon={<NotebookPen size={20} />} action={<small>{text.length} / 500</small>}>
        <label htmlFor={id}>调档笔记</label>
      </Title>
      <textarea
        id={id}
        value={text}
        onChange={(e) => setDraft(e.target.value)}
        aria-describedby={id + '-note'}
        rows={3}
        maxLength={500}
        placeholder={placeholder}
      />
      <p id={id + '-note'} role="status" className={'meta ' + (dirty ? 'gold' : '')}>
        {dirty
          ? '尚未保存，离开前请保存笔记。'
          : saved
            ? '已保存在当前档案，跨日期可查看。'
            : '保存后可在目录中按「笔记」筛选。'}
      </p>
      <div className={s.noteActions}>
        {saved && (
          <Button variant="ghost" aria-label="删除调档笔记" onClick={() => setConfirm(true)}>
            <Trash2 />
            删除
          </Button>
        )}
        <Button variant="gold" disabled={!text.trim() || !dirty} onClick={save}>
          <Save />
          保存笔记
        </Button>
      </div>
      <Modal open={confirm} title="删除调档笔记？" onClose={() => setConfirm(false)}>
        <div className="stack">
          <p>
            将删除当前档案中「{machine.name}」的笔记{dirty ? '和未保存的修改' : ''}。此操作无法撤回。
          </p>
          <div className="row">
            <Button onClick={() => setConfirm(false)}>取消</Button>
            <Button variant="danger" onClick={remove}>
              <Trash2 />
              确认删除
            </Button>
          </div>
        </div>
      </Modal>
    </Card>
  )
}

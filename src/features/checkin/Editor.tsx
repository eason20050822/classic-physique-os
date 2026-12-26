import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Camera, ImagePlus, LockKeyhole, RotateCcw, Save, Trash2 } from 'lucide-react'
import { CheckInSchema, views } from '@/types'
import type { CheckIn } from '@/types'
import { editDay, flushStorage, getState, notify, useApp } from '@/state'
import { getDay } from '@/lib/time'
import { Button, Field, Modal } from '@/ui'
import { acceptedPhotos, compressPhoto } from './compress'
import { Angles } from './Photos'
import { grades, photoCount } from './records'
import type { Angle } from './records'
import s from './editor.module.css'

type Score = (typeof grades)[number]['key']
type Draft = Pick<CheckIn, 'notes' | 'photos'> & Partial<Pick<CheckIn, Score>>
type Changes = { original?: CheckIn; value: Draft }
type Operation = 'save' | 'delete'
const blank: Draft = { photos: {}, notes: '' }

function matches(a?: Draft, b?: Draft) {
  if (!a || !b) return a === b
  return (
    a.notes === b.notes &&
    grades.every(({ key }) => a[key] === b[key]) &&
    views.every((view) => a.photos[view] === b.photos[view])
  )
}

function Ratings({ value, set }: { value: Draft; set: (score: Score, points: number) => void }) {
  return (
    <div className={s.ratings}>
      <div className="between">
        <h3>四项自评</h3>
        <small>1 最弱 · 5 最明显</small>
      </div>
      {grades.map(({ key, label, hint }) => (
        <div key={key} role="radiogroup" aria-label={label} aria-required="true">
          <div className="between">
            <span>{label}</span>
            <small>{hint}</small>
          </div>
          <div className={s.options}>
            {[1, 2, 3, 4, 5].map((points) => (
              <label key={points}>
                <input
                  type="radio"
                  name={key}
                  aria-label={label + ' ' + points + ' 分'}
                  value={points}
                  checked={points === value[key]}
                  onChange={() => set(key, points)}
                />
                <span>{points}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export default function Editor({
  date,
  initial,
  close,
  finish,
}: {
  date: string
  initial: Angle
  close: () => void
  finish: (operation: Operation, angle: Angle) => void
}) {
  const { profile, mode, storageError } = useApp()
  const current = getDay(profile, date).checkIn
  const [changes, update] = useState<Changes>()
  const [angle, choose] = useState(initial)
  const [photoError, setPhotoError] = useState('')
  const [info, setInfo] = useState('')
  const [error, setError] = useState('')
  const [processing, setProcessing] = useState(false)
  const [writing, setWriting] = useState(false)
  const [retry, setRetry] = useState<Operation>()
  const album = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const original = changes ? changes.original : current
  const value = changes?.value ?? current ?? blank
  const modified = !matches(value, original ?? blank)
  const conflict = !!changes && !matches(original, current) && !matches(value, current) && !retry && !writing
  const busy = processing || writing
  const unsaved = modified || busy || !!retry
  const photo = value.photos[angle]
  const originalPhoto = original?.photos[angle]

  useEffect(() => {
    if (!unsaved) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  function dismiss() {
    if (writing) return
    const prompt = retry
      ? '变更只保留在此标签页。关闭编辑器后，请尽快导出 JSON 备份。要继续关闭吗？'
      : '这次修改还没有保存，确定放弃并关闭？'
    if (!unsaved || confirm(prompt)) close()
  }

  function selectFile(input: HTMLInputElement | null) {
    if (photo && photo !== originalPhoto && !confirm('要替换刚选的' + angle + '照片吗？这张照片还没有保存。'))
      return
    input?.click()
  }

  function change(apply: (draft: Draft) => Draft) {
    update((previous) => ({
      original: previous ? previous.original : current,
      value: apply(previous?.value ?? current ?? blank),
    }))
    setError('')
  }

  function changePhoto(src?: string) {
    change((draft) => {
      const photos = { ...draft.photos }
      if (src) photos[angle] = src
      else delete photos[angle]
      return { ...draft, photos }
    })
    setPhotoError('')
  }

  async function read(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file || busy) return
    setInfo('')
    setPhotoError('')
    setProcessing(true)
    try {
      const { src, description } = await compressPhoto(file)
      changePhoto(src)
      setInfo(angle + '已压缩 · ' + description)
    } catch (reason) {
      setPhotoError(reason instanceof Error ? reason.message : '照片处理失败，请换一张重试。')
    } finally {
      setProcessing(false)
    }
  }

  async function commit(operation: Operation) {
    if (busy) return
    let next: CheckIn | undefined
    if (operation === 'delete') {
      if (!confirm('删除 ' + date + ' 的整条形体记录？照片、评分和笔记都会移除，其他日记和测量数据保留。'))
        return
    } else {
      const parsed = CheckInSchema.safeParse(value)
      if (!parsed.success) {
        const missing = grades.filter(({ key }) => !value[key]).map((item) => item.label)
        setError(
          missing.length
            ? '请给' + missing.join('、') + '打分，每项 1 至 5 分。'
            : '请检查照片和笔记后再保存。',
        )
        return
      }
      if (conflict && !confirm('这一天的记录已经更新，确定用当前草稿覆盖最新内容？')) return
      next = parsed.data
    }
    setError('')
    if (
      !editDay((day) => {
        if (next) day.checkIn = next
        else delete day.checkIn
      }, date)
    ) {
      setError(storageError || '未能保存，输入已保留。请检查档案状态后重试。')
      return
    }
    setWriting(true)
    const stored = await flushStorage()
    setWriting(false)
    const state = getState()
    if ((mode === 'private' && !stored) || state.storageError.startsWith('保存失败')) {
      update({ original, value })
      setRetry(operation)
      setError('写入本机失败，变更仅在本标签页可用。请腾出存储空间后重试，或导出 JSON 备份。')
      return
    }
    notify('已' + (operation === 'save' ? '保存 ' : '删除 ') + date + ' 的形体记录')
    finish(operation, angle)
  }

  return (
    <Modal open wide title={date + ' · ' + (original ? '编辑记录' : '记录形体')} onClose={dismiss}>
      <div className={s.editor}>
        {conflict && (
          <div role="alert" className="stack">
            <p className="gold">这一天的记录已有更新，当前显示的是你的草稿。</p>
            <Button
              onClick={() => {
                if (!confirm('放弃草稿并重新载入这一天的最新记录？')) return
                update(undefined)
                setError('')
                setPhotoError('')
                setInfo('')
              }}
              disabled={busy}
            >
              重新载入
            </Button>
          </div>
        )}
        <fieldset disabled={writing} className={s.columns}>
          <div className={s.photos}>
            <div className="between">
              <h3>形体照片</h3>
              <small>{photoCount(value)} / 4 个角度 · 可选</small>
            </div>
            <Angles
              selected={angle}
              photos={value.photos}
              editing
              disabled={busy}
              onChange={(view) => {
                choose(view)
                setInfo('')
                setPhotoError('')
              }}
            />
            <div className={s.controls}>
              <Button variant="outline" disabled={busy} onClick={() => selectFile(album.current)}>
                <ImagePlus />
                {photo ? '替换' : '添加'}
                {angle}
              </Button>
              <Button
                disabled={busy}
                aria-label={'拍摄' + angle + '照片'}
                onClick={() => selectFile(camera.current)}
              >
                <Camera />
                拍照
              </Button>
              {photo && (
                <Button
                  variant="danger"
                  disabled={busy}
                  aria-label={'删除' + angle + '照片'}
                  onClick={() => {
                    if (!confirm('移除这张' + angle + '照片？保存整条记录后生效。')) return
                    changePhoto()
                    setInfo('已移除' + angle + '照片，保存后生效。')
                  }}
                >
                  <Trash2 />
                  删除
                </Button>
              )}
            </div>
            <input
              className={s.file}
              type="file"
              hidden
              ref={album}
              accept={acceptedPhotos}
              aria-label={'选择' + angle + '照片'}
              onChange={(event) => void read(event)}
            />
            <input
              className={s.file}
              type="file"
              hidden
              ref={camera}
              accept="image/*"
              capture="environment"
              aria-label={'用相机拍摄' + angle}
              onChange={(event) => void read(event)}
            />
            <p className="meta">先点选角度，再选照片或拍照。支持 JPG、PNG、WebP，单张不超过 20 MB。</p>
            {photoError && (
              <p className="negative" role="alert">
                {photoError}
              </p>
            )}
            <div className={s.result} role="status">
              <span>{processing ? '正在本机压缩' + angle + '照片…' : info}</span>
              {originalPhoto && photo !== originalPhoto && (
                <Button
                  variant="ghost"
                  className="small"
                  disabled={busy}
                  onClick={() => {
                    changePhoto(originalPhoto)
                    setInfo('已还原' + angle + '照片。')
                  }}
                >
                  <RotateCcw />
                  还原原图
                </Button>
              )}
            </div>
          </div>
          <div className={s.entries}>
            <Ratings value={value} set={(key, points) => change((draft) => ({ ...draft, [key]: points }))} />
            <Field label="形体笔记" hint={value.notes.length + ' / 500'}>
              <textarea
                aria-label="形体笔记"
                value={value.notes}
                maxLength={500}
                placeholder="记录拍摄时间、动作和下一次想调整的细节"
                onChange={(event) => {
                  const notes = event.target.value
                  change((draft) => ({ ...draft, notes }))
                }}
              />
            </Field>
          </div>
        </fieldset>
        <p className={s.privacy}>
          <LockKeyhole size={16} />
          <span>
            照片仅存本机，导出的 JSON 备份可包含照片。
            {mode === 'demo'
              ? '当前修改存入体验档案，重置体验后会清除。'
              : '开启云同步后，评分和笔记会同步。'}
          </span>
        </p>
        <div className={s.commit}>
          {error && (
            <p role="alert" className="negative">
              {error}
            </p>
          )}
          <div className={s.footer}>
            {(current || retry === 'delete') && (
              <Button variant="danger" disabled={busy || conflict} onClick={() => void commit('delete')}>
                删除记录
              </Button>
            )}
            <Button variant="ghost" disabled={writing} onClick={dismiss}>
              取消
            </Button>
            <Button
              variant="gold"
              disabled={busy || (!!original && !modified && !retry)}
              onClick={() => void commit('save')}
            >
              <Save />
              {writing ? '保存中…' : '保存记录'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}

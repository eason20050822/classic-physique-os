import { useRef, useState } from 'react'
import { Database, Download, Upload, RotateCcw, Trash2, FileCheck2, HardDrive } from 'lucide-react'
import type { Mode, Profile } from '@/types'
import { useApp, parseBackup, replacePrivate, clearPrivate, getPrivate, notify, resetDemo } from '@/state'
import { pref } from '@/state/persistence'
import type { exportBackup } from '@/state/persistence'
import { Button, Card, Modal, Tag, Title } from '@/ui'
import s from './settings.module.css'

type ImportData = { profile: Profile; from: Mode | 'unknown'; filename: string }
const count = (profile: Profile) =>
  profile.days.reduce((acc, day) => acc + Object.keys(day.checkIn?.photos ?? {}).length, 0)
const caution = () => (pref('reconnect') === 'yes' ? '已连接云端，同步也可能覆盖其他设备上的个人档案。' : '')
export default function Backups({
  includePhotos,
  togglePhotos,
  saveBackup,
}: {
  includePhotos: boolean
  togglePhotos: (include: boolean) => void
  saveBackup: typeof exportBackup
}) {
  const { profile, lib, mode, hasPrivate } = useApp()
  const file = useRef<HTMLInputElement>(null)
  const [pending, stage] = useState<ImportData>()
  const [error, fail] = useState('')
  const [busy, lock] = useState(false)
  async function read(f: File | undefined) {
    if (!f) return
    fail('')
    lock(true)
    try {
      const raw = (await f.text()).replace(/^\uFEFF/, '')
      const next = parseBackup(raw, lib)
      const data = JSON.parse(raw)
      const from: ImportData['from'] = data.mode === 'demo' || data.mode === 'private' ? data.mode : 'unknown'
      stage({ profile: next, from, filename: f.name })
    } catch (e) {
      fail(
        e instanceof SyntaxError
          ? 'JSON 无法解析，请选择原始备份文件。'
          : e instanceof Error
            ? e.message
            : '读取备份失败，原数据未改动。',
      )
    } finally {
      lock(false)
    }
  }
  async function commit() {
    if (!pending || busy) return
    if (hasPrivate && !confirm('覆盖现有个人档案及本机照片？请确认已经留好备份。' + caution())) return
    lock(true)
    try {
      const task = replacePrivate(pending.profile)
      const ok = await task
      stage(undefined)
      notify(ok ? '备份已载入个人档案' : '仅当前页面可用，保存失败，请导出记录。', ok ? 'green' : 'red')
    } catch {
      stage(undefined)
      fail('备份未能写入，请检查文件和存储空间。')
    } finally {
      lock(false)
    }
  }
  async function remove() {
    if (
      !confirm(
        '清空当前设备的个人档案、训练记录与本地照片？此操作不可撤销。若绑定云端，会先断开连接并保留云端副本。',
      )
    )
      return
    lock(true)
    try {
      if (await clearPrivate()) notify('本机个人档案已清空')
      else notify('未能彻底清理本机档案，请检查浏览器存储。', 'red')
    } catch {
      notify('无法清理，请检查联网状态和存储权限。', 'red')
    } finally {
      lock(false)
    }
  }
  async function demo() {
    if (!confirm('恢复原始 16 周体验档案？所有体验模式下的修改将被移除。个人记录会保留。')) return
    lock(true)
    try {
      const ok = await resetDemo()
      notify(ok ? '已还原 16 周体验档案' : '更改尚未保存，请检查本机存储。', ok ? 'green' : 'red')
    } finally {
      lock(false)
    }
  }
  const local = getPrivate()
  return (
    <div className="stack">
      <Card>
        <Title
          icon={<Database size={21} />}
          action={<Tag tone="blue">{mode === 'demo' ? '体验档案' : '个人档案'}</Tag>}
        >
          备份与迁移
        </Title>
        <div className="stack">
          <p>
            当前档案有 {profile.days.length} 天记录，{profile.programs.length} 套自定计划，{count(profile)}{' '}
            个照片视角。备份包含记录和个人设置，不包含登录凭据。
          </p>
          <label className={s.checkbox}>
            <input type="checkbox" checked={includePhotos} onChange={(e) => togglePhotos(e.target.checked)} />
            含形体照片或体验图编号
          </label>
          <div className="row">
            <Button variant="gold" disabled={busy} onClick={() => saveBackup(profile, mode)}>
              <Download />
              导出 JSON 备份
            </Button>
            <Button disabled={busy} onClick={() => file.current?.click()}>
              <Upload />
              导入 JSON
            </Button>
            {mode === 'demo' && local && (
              <Button variant="outline" onClick={() => saveBackup(local, 'private')}>
                导出个人档案
              </Button>
            )}
            <input
              ref={file}
              type="file"
              accept=".json,application/json"
              hidden
              aria-label="选择 JSON 备份"
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                void read(f)
              }}
            />
          </div>
          {error && (
            <p role="alert" className="negative">
              {error}
            </p>
          )}
          <small>
            支持 FORMA v1
            备份或同结构的档案文件。导入前会校验字段、记录日期和跨库引用，确认后写入个人档案。JSON
            未加密，请保存在安全位置。
          </small>
        </div>
      </Card>
      <Card>
        <Title icon={<HardDrive size={21} />}>本机存储</Title>
        <div className="stack">
          <p>
            体验档案与个人档案独立保存在当前浏览器，照片较多时自动使用
            IndexedDB。清除站点数据、无痕窗口关闭或更换设备时可能丢失记录，请定期导出。
          </p>
          <small>
            本地数据未经加密。GitHub Pages
            同域下的其他网页可能访问浏览器存储。敏感资料请在独立可信域名及私人设备上使用。
          </small>
          <div className="row">
            <Button disabled={busy} onClick={() => void demo()}>
              <RotateCcw />
              重置体验档案
            </Button>
            {local && (
              <Button variant="danger" disabled={busy} onClick={() => void remove()}>
                <Trash2 />
                清空个人档案
              </Button>
            )}
          </div>
        </div>
      </Card>
      {pending && (
        <Modal
          open
          title="导入前确认"
          onClose={() => {
            if (!busy) stage(undefined)
          }}
        >
          <div className="stack">
            <p className="row">
              <FileCheck2 className="positive" />
              {pending.filename}
            </p>
            <div className={s.info}>
              <strong>{pending.profile.person.name}</strong>
              <p>
                {pending.profile.days.length} 天 · {pending.profile.programs.length} 套自定计划 ·{' '}
                {count(pending.profile)} 张照片或图号
              </p>
              <small>
                {pending.profile.person.start} 开始 · {pending.profile.person.goal}
              </small>
            </div>
            {pending.from === 'demo' && <p className="gold">这是模拟档案的备份，含虚构的训练与体检数据。</p>}
            <p>
              {hasPrivate ? '导入会替换本机个人档案和照片，无法合并。' : '导入后将创建个人档案。'}
              {caution()}
              {local &&
                !includePhotos &&
                ' 当前备份选项不含照片。如需保留照片，请先取消导入并勾选含形体照片。'}
            </p>
            <div className="row">
              {local && <Button onClick={() => saveBackup(local, 'private')}>先备份当前数据</Button>}
              <Button variant="gold" disabled={busy} onClick={() => void commit()}>
                确认导入个人档案
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

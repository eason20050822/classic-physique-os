import { useState } from 'react'
import { AlertCircle, Download, RefreshCw } from 'lucide-react'
import { blockedProfiles, discardUnreadable, notify } from '@/state'
import { exportOriginal } from '@/state/persistence'
import type { Mode } from '@/types'
import { Button } from '@/ui'

function RecordIssue({ mode }: { mode: Mode }) {
  const name = mode === 'private' ? '个人' : '体验'
  const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true)
    try {
      await exportOriginal(mode)
      notify('已请求下载原始记录。请核对文件并妥善保管。')
    } catch {
      notify('原始记录暂不可读。请保留站点数据，检查存储权限后刷新。', 'red')
    } finally {
      setBusy(false)
    }
  }
  async function remove() {
    if (
      !confirm(
        '清除本机无法读取的' +
          name +
          '档案及关联照片？这一步无法撤销，请确认原始记录已另存。' +
          (mode === 'private' ? '会断开本机云同步，云端副本会保留。' : ''),
      )
    )
      return
    setBusy(true)
    try {
      if (await discardUnreadable(mode)) notify('已清除本机无法读取的' + name + '档案')
      else notify('清除未完成，请刷新并核对浏览器存储。', 'red')
    } catch {
      notify('操作中断，请先核对存储权限。', 'red')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="recovery-banner" role="alert">
      <div className="row">
        <AlertCircle size={19} />
        <strong>{name}档案无法读取，已阻止覆盖</strong>
      </div>
      <p>请先另存原始数据，再检查浏览器存储和版本。原始文件可能不完整，包含的个人信息未经加密。</p>
      <div className="row">
        <Button variant="outline" className="small" disabled={busy} onClick={() => void save()}>
          <Download />
          导出{name}原始数据
        </Button>
        <Button className="small" disabled={busy} onClick={() => location.reload()}>
          <RefreshCw />
          刷新重试
        </Button>
        <Button variant="danger" className="small" disabled={busy} onClick={() => void remove()}>
          清除无法读取的{name}档案
        </Button>
      </div>
    </div>
  )
}
export default function Unreadable() {
  return (
    <>
      {blockedProfiles().map((mode) => (
        <RecordIssue key={mode} mode={mode} />
      ))}
    </>
  )
}

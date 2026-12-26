import { useRef, useState } from 'react'
import {
  ArrowUpRight,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  Copy,
  Download,
  ListChecks,
  MessagesSquare,
} from 'lucide-react'
import { editDay, navigate, notify, useApp } from '@/state'
import { openCalendar, openChat } from '@/state/overlays'
import type { Route } from '@/types'
import { Button, Card, Done, Gloss, Modal, Progress, Science, Title } from '@/ui'
import { destination } from './review'
import type { Review } from './review'
import { exportText } from './text'
import s from './coach.module.css'

const links: Partial<Record<Route, string>> = {
  recovery: '恢复记录',
  health: '健康记录',
  workout: '训练记录',
  nutrition: '饮食记录',
  physique: '体型数据',
  checkin: '形体对比',
  peak: '赛前日历',
  programs: '训练计划',
  coach: '复盘日期',
}
export function Related({ to, main = false }: { to?: Route; main?: boolean }) {
  const { brain } = useApp()
  const route = destination(to, brain.pause)
  if (!route || !links[route]) return null
  return (
    <Button
      variant={main ? (brain.pause ? 'danger' : 'outline') : 'ghost'}
      className={s.related}
      onClick={() => (route === 'coach' ? openCalendar() : navigate(route))}
    >
      {links[route]} <ChevronRight />
    </Button>
  )
}

export function Exports({ r }: { r: Review }) {
  const { brain, day, mode } = useApp()
  const [fallback, show] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const content = () => exportText(r, brain, day, mode)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content())
      notify('周报已复制，含训练与恢复摘要。')
    } catch {
      show(true)
    }
  }
  const save = () => {
    try {
      const file = new Blob(['\uFEFF', content()], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(file)
      const a = document.createElement('a')
      a.href = url
      a.download = 'FORMA-教练周报-' + r.end + '.txt'
      document.body.append(a)
      try {
        a.click()
        notify('已请求下载 ' + a.download)
      } finally {
        a.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 30000)
      }
    } catch {
      show(true)
    }
  }
  return (
    <>
      <div className={s.exports}>
        <Button variant="ghost" onClick={() => void copy()}>
          <Copy />
          复制周报
        </Button>
        <Button variant="ghost" onClick={save} aria-label="下载文本周报" title="下载 TXT 文本">
          <Download />
          下载文本
        </Button>
        <Button variant="outline" onClick={openChat} title="可选 AI 教练，需自行配置中转服务">
          <MessagesSquare />
          AI 对话
        </Button>
      </div>
      <Modal open={fallback} title="周报文本" onClose={() => show(false)}>
        <div className={'stack ' + s.manual}>
          <p>浏览器限制了自动导出。选中下方文本，使用系统复制功能保存周报。</p>
          <textarea ref={field} readOnly aria-label="周报全文" rows={10} value={fallback ? content() : ''} />
          <Button
            variant="gold"
            onClick={() => {
              field.current?.focus()
              field.current?.select()
            }}
          >
            全选文本
          </Button>
        </div>
      </Modal>
    </>
  )
}

export function Actions({ r }: { r: Review }) {
  const { day, brain } = useApp()
  const toggle = (id: string) =>
    editDay((d) => {
      const list = d.completed ?? []
      d.completed = list.includes(id) ? list.filter((k) => k !== id) : [...list, id]
    })
  return (
    <div className={s.closing}>
      <Card className={s.tasks}>
        <Title
          icon={<ListChecks size={20} />}
          action={
            <span aria-live="polite" className={s.tally}>
              {r.done === r.tasks.length && <CheckCheck size={18} />}
              已勾选 {r.done} / {r.tasks.length}
            </span>
          }
        >
          下周行动清单
        </Title>
        <Progress value={r.done} max={r.tasks.length} label="下周行动完成进度" />
        <p className="meta">
          勾选随 {r.end} 的周报保存。{brain.pause && '勾选不会解除暂停提醒。'}
        </p>
        <ul>
          {r.tasks.map((t) => (
            <li key={t.id}>
              <Done done={!!day.completed?.includes(t.id)} onClick={() => toggle(t.id)}>
                {t.task}
              </Done>
              <div className={s.why}>
                <Science label="为什么这样做">
                  <Gloss>{t.why}</Gloss>
                </Science>
                <Related to={t.to} />
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Card className={s.chat}>
        <Title icon={<MessagesSquare size={20} />}>继续聊这份周报</Title>
        <p>这份周报由本地规则生成，无需密钥。可选 AI 对话需要自行配置中转服务，发送前可选择是否附上摘要。</p>
        <Button variant="gold" onClick={openChat}>
          打开 AI 教练 <ArrowUpRight />
        </Button>
        <div>
          <Button variant="ghost" onClick={openCalendar}>
            <CalendarDays />
            切换复盘日期
          </Button>
          <Button variant="ghost" onClick={() => navigate('sources', 'methods')}>
            查看计算依据 <ChevronRight />
          </Button>
        </div>
      </Card>
    </div>
  )
}

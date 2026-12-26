import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, CircleStop, Send, Settings2, Trash2 } from 'lucide-react'
import { Button, Field, Modal, Segments, Tag } from '@/ui'
import { navigate, useApp } from '@/state'
import { pref, remember } from '@/state/persistence'
import { questions } from '@/data/coach-prompts'
import { coachSummary } from '@/lib/summary'
import { accessValid, askRelay, relayAddress } from '@/lib/dialogue'
import type { ChatMessage, Provider } from '@/types/dialogue'
import s from './chat.module.css'

export default function Chat({ close }: { close: () => void }) {
  const { brain, date, mode } = useApp()
  const [provider, select] = useState<Provider>(pref('relay.provider') === 'gemini' ? 'gemini' : 'openai')
  const [endpoint, setEndpoint] = useState(() => pref('relay.endpoint') ?? '')
  const [access, setAccess] = useState('')
  const [settings, edit] = useState(true)
  const [message, setMessage] = useState('')
  const [logs, add] = useState<ChatMessage[]>([])
  const [share, optIn] = useState(false)
  const [error, fail] = useState('')
  const [busy, setBusy] = useState(false)
  const controller = useRef<AbortController | undefined>(undefined)
  const end = useRef<HTMLDivElement>(null)
  const summary = useMemo(() => coachSummary(brain), [brain])
  const address = relayAddress(endpoint)
  const blocked = busy || !address || !accessValid(access)
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => {
    if (logs.length) end.current?.scrollIntoView({ block: 'nearest' })
  }, [logs])
  function reset() {
    if (logs.length && !confirm('清空本次对话及上下文？')) return false
    add([])
    optIn(false)
    fail('')
    return true
  }
  async function send() {
    if (blocked || !message.trim()) return
    const active = new AbortController()
    controller.current = active
    const timer = window.setTimeout(() => active.abort('timeout'), 55000)
    const pending: ChatMessage = { role: 'user', text: message.trim() }
    const messages = [...logs.slice(-6), pending]
    try {
      fail('')
      setBusy(true)
      const answer = await askRelay(
        address,
        access,
        { provider, messages, ...(share ? { summary } : {}) },
        active.signal,
      )
      if (active.signal.aborted) return
      setMessage('')
      add((prev) => [...prev, pending, { role: 'assistant', text: answer }].slice(-40) as ChatMessage[])
    } catch (e) {
      if (active.signal.aborted)
        fail(
          active.signal.reason === 'timeout'
            ? '请求超时，问题已保留。'
            : '已停止等待。已发出的内容可能已经到达服务器。',
        )
      else
        fail(
          e instanceof TypeError || e instanceof SyntaxError
            ? '无法取得回复，请核对网络、中转地址和跨域设置。'
            : e instanceof Error
              ? e.message
              : '未能取得回复。',
        )
    } finally {
      window.clearTimeout(timer)
      setBusy(false)
      controller.current = undefined
    }
  }
  return (
    <Modal open title="进阶教练对话" onClose={close}>
      <div className="stack">
        <div className="between">
          <Tag>
            {mode === 'demo' ? '体验档案' : '个人档案'} · {date}
          </Tag>
          <Button
            variant="ghost"
            className="small"
            onClick={() => {
              close()
              navigate('coach')
            }}
          >
            免费本地周报
            <ArrowUpRight />
          </Button>
        </div>
        {settings ? (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              if (blocked) return
              remember('relay.provider', provider)
              remember('relay.endpoint', address)
              edit(false)
              fail('')
            }}
          >
            <p>使用自己的中转服务提问。平台默认只运行本地规则，模型服务可能另行计费。</p>
            <Segments<Provider>
              label="模型服务"
              value={provider}
              onChange={select}
              items={[
                { value: 'openai', label: 'OpenAI' },
                { value: 'gemini', label: 'Gemini' },
              ]}
            />
            <Field label="中转地址" hint="仅使用自己部署或信任的服务，路径以 /coach 结尾。">
              <input
                type="url"
                name="relay-address"
                required
                autoComplete="off"
                value={endpoint}
                onChange={(e) => setEndpoint(e.target.value)}
                placeholder="https://…/coach"
              />
            </Field>
            {endpoint && !address && <p className="negative meta">请用 HTTPS 地址，无参数、密钥或锚点。</p>}
            <Field
              label="中转访问码"
              hint="输入自设的 24 至 180 位访问码，仅本次弹窗有效。切勿粘贴模型 API 密钥。"
            >
              <input
                type="password"
                autoComplete="off"
                required
                value={access}
                maxLength={180}
                onChange={(e) => setAccess(e.target.value.trim())}
              />
            </Field>
            {access && !accessValid(access) && (
              <p className="negative meta">请核对访问码长度和格式，避免使用供应商密钥。</p>
            )}
            <Button type="submit" variant="gold" disabled={blocked}>
              进入对话
            </Button>
            <small>
              仅保存中转地址和服务选择。
              <a
                href="https://github.com/eason20050822/classic-physique-os/blob/main/relay/README.md"
                target="_blank"
                rel="noreferrer"
              >
                部署自己的中转服务 ↗
              </a>
            </small>
          </form>
        ) : (
          <>
            <div className="between">
              <strong>{provider === 'openai' ? 'OpenAI' : 'Gemini'}</strong>
              <div className="row">
                <Button className="small" disabled={busy} aria-label="清空对话" onClick={reset}>
                  <Trash2 />
                </Button>
                <Button
                  className="small"
                  disabled={busy}
                  onClick={() => {
                    if (reset()) {
                      setAccess('')
                      edit(true)
                    }
                  }}
                >
                  <Settings2 />
                  更换服务
                </Button>
              </div>
            </div>
            <p className="meta">
              发送至 {address} 和所选模型。每次会附最近 3 轮对话，关闭弹窗会清空。不要写入身份信息或病历。
            </p>
            {logs.length ? (
              <div className={s.history} aria-live="polite">
                {logs.map((msg, i) => (
                  <div key={i} className={msg.role === 'user' ? s.mine : s.answer}>
                    <small>{msg.role === 'user' ? '我' : '模型建议'}</small>
                    <p>{msg.text}</p>
                  </div>
                ))}
                <div ref={end} />
              </div>
            ) : (
              <details className={s.suggestions}>
                <summary>常用问题</summary>
                {questions.map((q) => (
                  <button key={q} onClick={() => setMessage(q)} disabled={busy}>
                    {q}
                  </button>
                ))}
              </details>
            )}
            {brain.pause && <p className="negative">本地教练已建议暂停，请优先处理当前不适或异常记录。</p>}
            <div>
              <label className={s.share}>
                <input
                  type="checkbox"
                  checked={share}
                  onChange={(e) => optIn(e.target.checked)}
                  disabled={busy}
                />
                本次对话附上训练与恢复摘要
              </label>
              <details className={s.data}>
                <summary>预览可选摘要</summary>
                <small>
                  阶段、战备、体重与腰围变化、力量、睡眠、步数、饮食和有效组。照片、笔记、体检原值、姓名均排除。
                </small>
                <pre>{JSON.stringify(summary, null, 2)}</pre>
              </details>
            </div>
            <Field label="我的问题">
              <textarea
                value={message}
                maxLength={4000}
                rows={3}
                disabled={busy}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="输入问题，点击发送后才会请求模型。"
              />
            </Field>
            {error && (
              <p className="negative" role="alert">
                {error}
              </p>
            )}
            {busy ? (
              <Button onClick={() => controller.current?.abort()}>
                <CircleStop />
                正在等待，点击停止
              </Button>
            ) : (
              <Button variant="gold" onClick={() => void send()} disabled={blocked || !message.trim()}>
                <Send />
                {share ? '发送问题和摘要' : '发送问题'}
              </Button>
            )}
            <small>模型可能出错，不会自动修改记录。异常读数或持续疼痛请找合格医护评估。</small>
          </>
        )}
      </div>
    </Modal>
  )
}

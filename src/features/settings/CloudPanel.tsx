import { useState } from 'react'
import { Cloud, CloudDownload, CloudUpload, KeyRound, LogOut, Mail, RefreshCw } from 'lucide-react'
import { Button, Card, Field, Tag, Title } from '@/ui'
import { getPrivate, openOnboarding, useApp, type exportBackup } from '@/state'
import { cloudConfig, disconnect, sendCode, syncNow, useCloud, verifyCode } from '@/state/cloud'
import { pref } from '@/state/persistence'
import s from './settings.module.css'

export default function CloudPanel({ saveBackup }: { saveBackup: typeof exportBackup }) {
  const state = useCloud()
  const { hasPrivate } = useApp()
  const [url, setURL] = useState(() => cloudConfig().url)
  const [key, setKey] = useState(() => cloudConfig().key)
  const [email, setEmail] = useState(state.email)
  const [otp, setOtp] = useState('')
  const waiting = !state.signedIn && !!state.email
  const choose = state.signedIn && (!state.linked || state.status === 'conflict')
  const reconnect = pref('reconnect') === 'yes'
  const error = state.status === 'error'
  const local = getPrivate()
  async function leave() {
    if ((state.signedIn || reconnect) && !confirm('断开当前设备的云同步？本机档案和云端数据均会保留。'))
      return
    setOtp('')
    await disconnect()
  }
  async function chooseSide(side: 'upload' | 'download') {
    const question =
      side === 'upload'
        ? '将用本机个人档案覆盖云端版本，上传训练、饮食、健康数据、备注等记录，照片除外。确认上传？'
        : '将用云端个人档案覆盖本机记录，保留本机同日期的照片。请先导出备份。确认下载？'
    if (confirm(question)) await syncNow(side)
  }
  return (
    <Card>
      <Title
        icon={<Cloud size={21} />}
        action={
          <Tag tone={state.linked && !error && state.status !== 'conflict' ? 'green' : 'gold'}>
            {state.signedIn ? (state.linked ? '已绑定' : '已登录') : '可选'}
          </Tag>
        }
      >
        Supabase 云同步
      </Title>
      <div className="stack">
        <p>同一账号可在手机和电脑上同步个人记录。体验数据和形体照片留在本机，体检数值、笔记与评分会同步。</p>
        <div role="status" className={s.info}>
          {state.email && (
            <p>
              <strong>{state.email}</strong>
            </p>
          )}
          <p className={error ? 'negative' : state.status === 'live' ? 'positive' : 'gold'}>
            {state.message}
          </p>
        </div>
        {!state.signedIn && !waiting && (
          <>
            <details className={s.help}>
              <summary>首次设置说明</summary>
              <ol>
                <li>
                  在自己的 Supabase 项目 SQL Editor 运行{' '}
                  <a
                    href="https://github.com/eason20050822/classic-physique-os/blob/main/supabase/schema.sql"
                    target="_blank"
                    rel="noreferrer"
                  >
                    schema.sql
                  </a>
                  ，开启用户数据隔离与版本通知。
                </li>
                <li>
                  在 Auth 的{' '}
                  <a
                    href="https://supabase.com/docs/guides/auth/auth-email-passwordless"
                    target="_blank"
                    rel="noreferrer"
                  >
                    邮件模板
                  </a>
                  里分别打开 Confirm sign up（首次确认）和 Magic link or
                  OTP（再次登录）。两封邮件的正文都要加入 <code>{'{{ .Token }}'}</code>
                  ，这样新老账号都能收到验证码。
                </li>
                <li>
                  默认发信服务仅支持项目团队成员的邮箱。使用其他邮箱前，请先配置{' '}
                  <a href="https://supabase.com/docs/guides/auth/auth-smtp" target="_blank" rel="noreferrer">
                    自己的邮件服务
                  </a>
                  。
                </li>
                <li>
                  填写同一项目地址、公钥和邮箱。首台设备上传，另一设备首次登录后下载。只使用自己管理且信任的项目。
                </li>
              </ol>
            </details>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault()
                void sendCode(url, key, email)
              }}
            >
              <Field label="项目网址">
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setURL(e.target.value)}
                  placeholder="https://项目编号.supabase.co"
                  required
                  autoComplete="off"
                />
              </Field>
              <Field
                label="Publishable 公钥"
                hint="只接受公开的 publishable 或旧版 anon，禁止使用 secret 或 service_role。"
              >
                <input
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  required
                  autoComplete="off"
                  placeholder="sb_publishable_…"
                />
              </Field>
              <Field label="登录邮箱">
                <input
                  value={email}
                  type="email"
                  required
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </Field>
              <Button variant="gold" type="submit" disabled={state.busy}>
                <Mail />
                发送邮箱验证码
              </Button>
            </form>
          </>
        )}
        {waiting && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              void verifyCode(otp)
            }}
          >
            <Field label="邮件验证码" hint="只收到链接？请检查注册确认和登录邮件是否都包含验证码。">
              <input
                value={otp}
                autoComplete="one-time-code"
                onChange={(e) => setOtp(e.target.value)}
                required
                inputMode="numeric"
                minLength={4}
                maxLength={16}
              />
            </Field>
            <div className="row">
              <Button variant="gold" type="submit" disabled={state.busy}>
                <KeyRound />
                验证并登录
              </Button>
              <Button disabled={state.busy} onClick={() => void sendCode(url, key, state.email)}>
                重新发送
              </Button>
            </div>
          </form>
        )}
        {choose && (
          <>
            <p>选择要保留的档案。首次同步会覆盖另一端，之后自动比较版本。遇到冲突会暂停。</p>
            <div className="row">
              {hasPrivate ? (
                <Button variant="gold" disabled={state.busy} onClick={() => void chooseSide('upload')}>
                  <CloudUpload />
                  上传本机档案
                </Button>
              ) : (
                <Button disabled={state.busy} onClick={openOnboarding}>
                  新建本机档案
                </Button>
              )}
              <Button variant="outline" disabled={state.busy} onClick={() => void chooseSide('download')}>
                <CloudDownload />
                下载云端档案
              </Button>
              {local && <Button onClick={() => saveBackup(local, 'private')}>先导出备份</Button>}
            </div>
          </>
        )}
        <div className="row">
          {state.linked && !choose && (
            <Button disabled={state.busy} variant="outline" onClick={() => void syncNow()}>
              <RefreshCw />
              {state.busy ? '同步中' : '立即同步'}
            </Button>
          )}
          {(waiting || state.signedIn || reconnect) && (
            <Button disabled={state.busy} variant="ghost" onClick={() => void leave()}>
              <LogOut />
              {waiting ? '更换邮箱' : '断开连接'}
            </Button>
          )}
        </div>
        <small>连接信息和登录状态由本机浏览器保存。请勿在公共设备绑定。断开连接不会删除云端记录。</small>
      </div>
    </Card>
  )
}

import { ChatRequestSchema, ChatResponseSchema } from '@/types/dialogue'
import type { ChatRequest } from '@/types/dialogue'

export function relayAddress(raw: string) {
  try {
    const url = new URL(raw.trim())
    const isDev = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (url.protocol !== 'https:' && !(isDev && url.protocol === 'http:')) return
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname.replace(/\/$/, '') !== '/coach'
    )
      return
    if (['api.openai.com', 'generativelanguage.googleapis.com'].includes(url.hostname)) return
    return url.origin + '/coach'
  } catch {
    return
  }
}
export function accessValid(key: string) {
  return /^[!-~]{24,180}$/.test(key) && !/^(sk-|AIza|sb_secret_|ghp_|github_pat_|eyJ)/i.test(key)
}
const errors: Record<number, string> = {
  400: '消息或摘要格式不符，请检查接口版本。',
  401: '访问码不匹配，请检查中转服务配置。',
  403: '请把网站来源加入中转服务的允许列表。',
  404: '中转地址应以 /coach 结尾。',
  429: '调用频率或额度已达限制，请稍后再试。',
  502: '没有收到可用回复，请检查模型服务与服务器配置。',
  503: '中转服务尚未设置此模型或访问码。',
  504: '模型响应超时，请稍后再试。',
}
export async function askRelay(endpoint: string, access: string, input: ChatRequest, signal: AbortSignal) {
  const url = relayAddress(endpoint)
  if (!url || !accessValid(access)) throw Error('请填写自己的安全中转地址和独立访问码。')
  const body = ChatRequestSchema.safeParse(input)
  if (!body.success) throw Error('消息格式或长度不合要求，请重新输入。')
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + access },
    credentials: 'omit',
    signal,
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    body: JSON.stringify(body.data),
  })
  if (!response.ok) throw Error(errors[response.status] ?? '中转访问失败，请先核对配置。')
  const payload = ChatResponseSchema.safeParse(await response.json())
  if (!payload.success) throw Error('未收到符合 FORMA 格式的文本。')
  return payload.data.text
}

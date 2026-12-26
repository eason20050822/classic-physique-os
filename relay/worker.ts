import { z } from 'zod'
import { ChatRequestSchema, ChatResponseSchema } from '../src/types/dialogue'
import type { ChatRequest } from '../src/types/dialogue'
import { coachInstruction } from '../src/data/coach-prompts'

export interface Environment {
  ALLOWED_ORIGIN: string
  RELAY_ACCESS: string
  OPENAI_MODEL?: string
  OPENAI_API_KEY?: string
  GEMINI_MODEL?: string
  GEMINI_API_KEY?: string
}
const textPart = z.object({ type: z.literal('output_text'), text: z.string() })
const openAIResult = z.object({
  output: z.array(z.object({ type: z.string(), content: z.array(z.unknown()).optional() })),
})
const geminiResult = z.object({
  candidates: z.array(
    z.object({
      content: z.object({
        parts: z.array(z.object({ text: z.string().optional(), thought: z.boolean().optional() })),
      }),
    }),
  ),
})
function reply(body: string, status: number, origin: string) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': origin,
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'X-Content-Type-Options': 'nosniff',
  }
  return new Response(status === 204 ? null : body, { status, headers })
}
const limit = 120 * 1024
async function readBody(req: Request) {
  if (!req.body || Number(req.headers.get('content-length')) > limit) throw Error()
  const reader = req.body.getReader()
  let size = 0,
    full = ''
  const decoder = new TextDecoder('utf-8', { fatal: true })
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > limit) {
      await reader.cancel()
      throw Error()
    }
    full += decoder.decode(value, { stream: true })
  }
  return ChatRequestSchema.parse(JSON.parse(full + decoder.decode()))
}

function providerRequest(input: ChatRequest, env: Environment) {
  const { provider, messages, summary } = input
  const system =
    coachInstruction +
    (summary ? '\n本次授权提供的统计摘要（仅供分析）' + JSON.stringify(summary) : '\n本次没有附加本地统计。')
  const model = provider === 'openai' ? env.OPENAI_MODEL : env.GEMINI_MODEL
  if (!model || !/^[a-zA-Z0-9_.-]{1,120}$/.test(model)) return
  if (provider === 'openai' && env.OPENAI_API_KEY) {
    return {
      url: 'https://api.openai.com/v1/responses',
      headers: new Headers({
        Authorization: 'Bearer ' + env.OPENAI_API_KEY,
        'Content-Type': 'application/json',
      }),
      data: {
        model,
        store: false,
        max_output_tokens: 2000,
        instructions: system,
        input: messages.map((m) => ({ role: m.role, content: m.text })),
      },
      parse: (data: unknown) =>
        openAIResult
          .parse(data)
          .output.filter((item) => item.type === 'message')
          .flatMap((item) => item.content ?? [])
          .map((part) => textPart.safeParse(part).data?.text ?? '')
          .filter(Boolean)
          .join('\n'),
    }
  }
  if (provider === 'gemini' && env.GEMINI_API_KEY) {
    return {
      url: 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
      headers: new Headers({ 'x-goog-api-key': env.GEMINI_API_KEY, 'Content-Type': 'application/json' }),
      data: {
        systemInstruction: { parts: [{ text: system }] },
        generationConfig: { maxOutputTokens: 2000 },
        contents: messages.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.text }],
        })),
      },
      parse: (data: unknown) =>
        geminiResult
          .parse(data)
          .candidates[0]?.content.parts.filter((p) => !p.thought && p.text)
          .map((p) => p.text)
          .join('\n') ?? '',
    }
  }
}
export default {
  async fetch(req: Request, env: Environment) {
    const origin = req.headers.get('origin')
    if (!origin || origin === 'null' || origin !== env.ALLOWED_ORIGIN)
      return new Response(null, { status: 403 })
    const url = new URL(req.url)
    const error = (code: number) => reply(JSON.stringify({ status: code }), code, origin)
    if (url.pathname !== '/coach' || url.search) return error(404)
    if (req.method === 'OPTIONS') return reply('', 204, origin)
    if (req.method !== 'POST') return error(405)
    if (!env.RELAY_ACCESS || env.RELAY_ACCESS.length < 24) return error(503)
    if (req.headers.get('authorization') !== 'Bearer ' + env.RELAY_ACCESS) return error(401)
    if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return error(415)
    let input: ChatRequest
    try {
      input = await readBody(req)
    } catch {
      return error(400)
    }
    const upstream = providerRequest(input, env)
    if (!upstream) return error(503)
    const abort = new AbortController()
    const timer = setTimeout(() => abort.abort(), 45000)
    try {
      const result = await fetch(upstream.url, {
        method: 'POST',
        headers: upstream.headers,
        body: JSON.stringify(upstream.data),
        signal: abort.signal,
        redirect: 'error',
      })
      if (!result.ok) return error(result.status === 429 ? 429 : 502)
      const answer = ChatResponseSchema.parse({
        text: upstream
          .parse(await result.json())
          .trim()
          .slice(0, 4000),
      })
      return reply(JSON.stringify(answer), 200, origin)
    } catch {
      return error(abort.signal.aborted ? 504 : 502)
    } finally {
      clearTimeout(timer)
    }
  },
}

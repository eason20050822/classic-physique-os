import { afterEach, describe, expect, it, vi } from 'vitest'
import worker from '../relay/worker'
import type { Environment } from '../relay/worker'
import { accessValid, askRelay, relayAddress } from '../src/lib/dialogue'
import { coachSummary } from '../src/lib/summary'
import { assess } from '../src/lib/brain'
import { demo, lib } from '../src/data'
import { demoDate } from '../src/data/registry'
import type { ChatRequest } from '../src/types/dialogue'

const origin = 'https://host.invalid'
const endpoint = 'https://relay.invalid/coach'
const access = 'X'.repeat(28)
const env: Environment = {
  ALLOWED_ORIGIN: origin,
  RELAY_ACCESS: access,
  OPENAI_MODEL: 'fixture-a',
  OPENAI_API_KEY: 'mock-o',
  GEMINI_MODEL: 'fixture-b',
  GEMINI_API_KEY: 'mock-g',
}
const input: ChatRequest = {
  provider: 'openai',
  messages: [
    { role: 'user', text: '肩部怎么热身？' },
    { role: 'assistant', text: '沿计划动作轻练。' },
    { role: 'user', text: '怎样决定今天的次数？' },
  ],
}
const req = (value: unknown, other: Record<string, string> = {}) =>
  new Request(endpoint, {
    method: 'POST',
    headers: { origin, Authorization: 'Bearer ' + access, 'Content-Type': 'application/json', ...other },
    body: JSON.stringify(value),
  })
afterEach(() => vi.unstubAllGlobals())
describe('optional relay boundary', () => {
  it('accepts only a clean HTTPS relay address or local dev and a separate code', () => {
    expect(relayAddress(endpoint + '/')).toBe(endpoint)
    expect(relayAddress('http://localhost:8787/coach')).toBe('http://localhost:8787/coach')
    for (const a of [
      'http://server.invalid/coach',
      'https://me@abc/coach',
      endpoint + '?key=red',
      endpoint + '#text',
      'https://api.openai.com/coach',
      'https://x.invalid/',
    ])
      expect(relayAddress(a)).toBeUndefined()
    expect(accessValid('sk-' + access)).toBe(false)
    expect(accessValid('AIza' + access)).toBe(false)
    expect(accessValid(access)).toBe(true)
  })
  it('rejects excess fields, missing auth and cross-origin requests without contacting a vendor', async () => {
    const f = vi.fn()
    vi.stubGlobal('fetch', f)
    expect((await worker.fetch(req(input, { origin: 'https://different.invalid' }), env)).status).toBe(403)
    expect((await worker.fetch(req(input, { Authorization: '' }), env)).status).toBe(401)
    expect((await worker.fetch(req({ ...input, summary: { notes: 'raw' } }), env)).status).toBe(400)
    expect((await worker.fetch(req({ ...input, profile: demo }), env)).status).toBe(400)
    expect((await worker.fetch(req(input), { ...env, OPENAI_MODEL: undefined })).status).toBe(503)
    expect(
      (await worker.fetch(new Request(endpoint, { method: 'OPTIONS', headers: { origin } }), env)).status,
    ).toBe(204)
    expect(f).not.toHaveBeenCalled()
  })
  it('delivers only structured trends by explicit selection and extracts text from the Responses array', async () => {
    const summary = coachSummary(assess(demo, demoDate, lib))
    const f = vi.fn(async (_url: string, _options: RequestInit) =>
      Response.json({
        output: [
          { type: 'reasoning', content: [{ text: 'ignore' }] },
          { type: 'message', content: [{ type: 'output_text', text: '保持两次余力。' }] },
        ],
      }),
    )
    vi.stubGlobal('fetch', f)
    const response = await worker.fetch(req({ ...input, summary }), env)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin)
    expect(await response.json()).toEqual({ text: '保持两次余力。' })
    const [url, init] = f.mock.calls[0]
    const sent = String(init.body)
    expect(url).toBe('https://api.openai.com/v1/responses')
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer mock-o')
    expect(sent).not.toContain(access)
    expect(sent).not.toContain(demo.person.name)
    expect(sent).not.toContain('checkIn')
    expect(sent).not.toContain('testosterone')
    expect(JSON.parse(sent)).toMatchObject({
      store: false,
      model: 'fixture-a',
      instructions: expect.stringContaining('readiness'),
    })
  })
  it('omits summary by default and maps assistant roles for Gemini without exposing thoughts', async () => {
    const f = vi.fn(async (_url: string, _options: RequestInit) =>
      Response.json({
        candidates: [
          { content: { parts: [{ thought: true, text: 'ignore' }, { text: '做轻负荷试验组。' }] } },
        ],
      }),
    )
    vi.stubGlobal('fetch', f)
    const response = await worker.fetch(req({ ...input, provider: 'gemini' }), env)
    expect(await response.json()).toEqual({ text: '做轻负荷试验组。' })
    const [url, init] = f.mock.calls[0]
    expect(url.endsWith('fixture-b:generateContent')).toBe(true)
    expect(new Headers(init.headers).get('x-goog-api-key')).toBe('mock-g')
    const payload = JSON.parse(String(init.body))
    expect(payload.contents[1].role).toBe('model')
    expect(payload.systemInstruction.parts[0].text).not.toContain('readiness')
  })
  it('never echoes upstream errors, and validates response payloads before use', async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(new Response('sensitive', { status: 500 }))
      .mockResolvedValueOnce(Response.json({ html: 'untrusted' }))
      .mockResolvedValueOnce(Response.json({ text: '回答' }))
    vi.stubGlobal('fetch', f)
    const response = await worker.fetch(req(input), env)
    expect(response.status).toBe(502)
    expect(await response.text()).not.toContain('sensitive')
    const controller = new AbortController()
    await expect(askRelay(endpoint, access, input, controller.signal)).rejects.toThrow('格式')
    expect(await askRelay(endpoint, access, input, controller.signal)).toBe('回答')
    expect(f.mock.calls[2][1]).toMatchObject({
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      cache: 'no-store',
    })
  })
})

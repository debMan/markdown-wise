import { describe, it, expect, vi, beforeEach } from 'vitest'
import { OpenAIProvider } from '../../../src/providers/OpenAIProvider'

// ─── fetch mock ───────────────────────────────────────────────────────────────

function mockFetch(body: unknown, status = 200) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body)),
  })
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('OpenAIProvider', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('returns the content of the first choice', async () => {
    const expected = '{"issues":[]}'
    globalThis.fetch = mockFetch({
      choices: [{ message: { content: expected } }],
    })

    const provider = new OpenAIProvider('sk-test', 'gpt-4o-mini')
    const result = await provider.check('system prompt', 'user text')
    expect(result).toBe(expected)
  })

  it('sends Authorization header with Bearer token', async () => {
    globalThis.fetch = mockFetch({ choices: [{ message: { content: 'ok' } }] })

    const provider = new OpenAIProvider('sk-abc', 'gpt-4o-mini')
    await provider.check('sys', 'user')

    const [, options] = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ]
    expect((options.headers as Record<string, string>)['Authorization']).toBe('Bearer sk-abc')
  })

  it('POSTs to the correct endpoint', async () => {
    globalThis.fetch = mockFetch({ choices: [{ message: { content: '' } }] })

    const provider = new OpenAIProvider('k', 'gpt-4o-mini', 'https://api.openai.com/v1')
    await provider.check('s', 'u')

    const [url] = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0] as [string]
    expect(url).toBe('https://api.openai.com/v1/chat/completions')
  })

  it('uses a custom base URL', async () => {
    globalThis.fetch = mockFetch({ choices: [{ message: { content: '' } }] })

    const provider = new OpenAIProvider('k', 'model', 'http://localhost:11434/v1')
    await provider.check('s', 'u')

    const [url] = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0] as [string]
    expect(url).toBe('http://localhost:11434/v1/chat/completions')
  })

  it('throws on non-2xx response', async () => {
    globalThis.fetch = mockFetch({ error: 'Unauthorized' }, 401)

    const provider = new OpenAIProvider('bad-key', 'gpt-4o-mini')
    await expect(provider.check('sys', 'user')).rejects.toThrow('OpenAI 401')
  })

  it('strips markdown code fences from response', async () => {
    globalThis.fetch = mockFetch({
      choices: [{ message: { content: '```json\n{"issues":[]}\n```' } }],
    })

    const provider = new OpenAIProvider('k', 'gpt-4o-mini')
    const result = await provider.check('s', 'u')
    expect(result).toBe('{"issues":[]}')
  })

  it('includes temperature: 0 in the request body', async () => {
    globalThis.fetch = mockFetch({ choices: [{ message: { content: '' } }] })

    const provider = new OpenAIProvider('k', 'gpt-4o-mini')
    await provider.check('s', 'u')

    const [, options] = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      { body: string },
    ]
    const body = JSON.parse(options.body)
    expect(body.temperature).toBe(0)
  })
})

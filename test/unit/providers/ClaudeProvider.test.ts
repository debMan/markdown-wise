import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ClaudeProvider } from '../../../src/providers/ClaudeProvider'

function mockFetch(body: unknown, status = 200) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body)),
  })
}

function claudeResponse(text: string) {
  return {
    content: [{ type: 'text', text }],
  }
}

describe('ClaudeProvider', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('returns the text from the first content block', async () => {
    globalThis.fetch = mockFetch(claudeResponse('{"issues":[]}'))

    const provider = new ClaudeProvider('key', 'claude-3-haiku-20240307')
    expect(await provider.check('sys', 'user')).toBe('{"issues":[]}')
  })

  it('sends x-api-key header', async () => {
    globalThis.fetch = mockFetch(claudeResponse(''))

    const provider = new ClaudeProvider('MY_KEY', 'claude-3-haiku-20240307')
    await provider.check('s', 'u')

    const [, options] = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ]
    expect((options.headers as Record<string, string>)['x-api-key']).toBe('MY_KEY')
  })

  it('sends the anthropic-version header', async () => {
    globalThis.fetch = mockFetch(claudeResponse(''))

    const provider = new ClaudeProvider('k', 'claude-3-haiku-20240307')
    await provider.check('s', 'u')

    const [, options] = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ]
    expect((options.headers as Record<string, string>)['anthropic-version']).toBe('2023-06-01')
  })

  it('POSTs to the Anthropic messages endpoint', async () => {
    globalThis.fetch = mockFetch(claudeResponse(''))

    const provider = new ClaudeProvider('k', 'claude-3-haiku-20240307')
    await provider.check('s', 'u')

    const [url] = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0] as [string]
    expect(url).toBe('https://api.anthropic.com/v1/messages')
  })

  it('sends system prompt and user message in the body', async () => {
    globalThis.fetch = mockFetch(claudeResponse(''))

    const provider = new ClaudeProvider('k', 'claude-3-haiku-20240307')
    await provider.check('SYS', 'USER')

    const [, options] = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      { body: string },
    ]
    const body = JSON.parse(options.body)
    expect(body.system).toBe('SYS')
    expect(body.messages[0].content).toBe('USER')
    expect(body.messages[0].role).toBe('user')
  })

  it('throws on non-2xx response', async () => {
    globalThis.fetch = mockFetch({ error: { type: 'authentication_error' } }, 401)

    const provider = new ClaudeProvider('bad', 'claude-3-haiku-20240307')
    await expect(provider.check('s', 'u')).rejects.toThrow('Claude 401')
  })

  it('strips markdown code fences', async () => {
    globalThis.fetch = mockFetch(claudeResponse('```json\n{"issues":[]}\n```'))

    const provider = new ClaudeProvider('k', 'claude-3-haiku-20240307')
    expect(await provider.check('s', 'u')).toBe('{"issues":[]}')
  })

  it('includes max_tokens and temperature in the body', async () => {
    globalThis.fetch = mockFetch(claudeResponse(''))

    const provider = new ClaudeProvider('k', 'claude-3-haiku-20240307')
    await provider.check('s', 'u')

    const [, options] = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      { body: string },
    ]
    const body = JSON.parse(options.body)
    expect(body.max_tokens).toBeGreaterThan(0)
    expect(body.temperature).toBe(0)
  })
})

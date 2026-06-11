import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GeminiProvider } from '../../../src/providers/GeminiProvider'

function mockFetch(body: unknown, status = 200) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body)),
  })
}

function geminiResponse(text: string) {
  return {
    candidates: [{ content: { parts: [{ text }] } }],
  }
}

describe('GeminiProvider', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('returns the text from the first candidate', async () => {
    globalThis.fetch = mockFetch(geminiResponse('{"issues":[]}'))

    const provider = new GeminiProvider('api-key', 'gemini-1.5-flash')
    const result = await provider.check('sys', 'user')
    expect(result).toBe('{"issues":[]}')
  })

  it('appends the API key as a query parameter', async () => {
    globalThis.fetch = mockFetch(geminiResponse(''))

    const provider = new GeminiProvider('MY_KEY', 'gemini-1.5-flash')
    await provider.check('s', 'u')

    const [url] = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0] as [string]
    expect(url).toContain('key=MY_KEY')
  })

  it('uses the specified model in the URL', async () => {
    globalThis.fetch = mockFetch(geminiResponse(''))

    const provider = new GeminiProvider('key', 'gemini-1.5-pro')
    await provider.check('s', 'u')

    const [url] = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0] as [string]
    expect(url).toContain('gemini-1.5-pro')
  })

  it('sends systemInstruction and user content in the body', async () => {
    globalThis.fetch = mockFetch(geminiResponse(''))

    const provider = new GeminiProvider('k', 'gemini-1.5-flash')
    await provider.check('SYS', 'USER')

    const [, options] = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      { body: string },
    ]
    const body = JSON.parse(options.body)
    expect(body.systemInstruction.parts[0].text).toBe('SYS')
    expect(body.contents[0].parts[0].text).toBe('USER')
  })

  it('throws on non-2xx response', async () => {
    globalThis.fetch = mockFetch({ error: { message: 'Quota exceeded', code: 429 } }, 429)

    const provider = new GeminiProvider('k', 'gemini-1.5-flash')
    await expect(provider.check('s', 'u')).rejects.toThrow('Gemini 429')
  })

  it('strips markdown code fences', async () => {
    globalThis.fetch = mockFetch(geminiResponse('```json\n{"issues":[]}\n```'))

    const provider = new GeminiProvider('k', 'gemini-1.5-flash')
    expect(await provider.check('s', 'u')).toBe('{"issues":[]}')
  })
})

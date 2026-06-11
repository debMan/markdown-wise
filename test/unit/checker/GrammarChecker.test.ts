import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GrammarChecker } from '../../../src/checker/GrammarChecker'
import { BaseProvider } from '../../../src/providers/BaseProvider'
import { makeTextDocument, Selection, Position } from '../../__mocks__/vscode'
import type { ExtensionConfig } from '../../../src/types'
import { DEFAULT_PER_ISSUE_PROMPT } from '../../../src/constants'

// ─── Mock provider ────────────────────────────────────────────────────────────

class MockProvider extends BaseProvider {
  readonly name = 'Mock'
  check = vi.fn<[string, string], Promise<string>>()
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeConfig(overrides: Partial<ExtensionConfig> = {}): ExtensionConfig {
  return {
    provider: 'openai',
    model: 'gpt-4o-mini',
    apiUrl: '',
    language: 'American English',
    filesInclude: ['**/*.md'],
    filesExclude: [],
    systemPrompt: DEFAULT_PER_ISSUE_PROMPT,
    largeFileThreshold: 100, // low threshold to easily test full-doc path
    checkOnSave: true,
    ...overrides,
  }
}

const NO_ISSUES_JSON = JSON.stringify({ issues: [] })
const ONE_ISSUE_JSON = JSON.stringify({
  issues: [
    { original: 'teh', suggestion: 'the', message: 'Misspelling', type: 'spelling' },
  ],
})

// ─── checkDocument ────────────────────────────────────────────────────────────

describe('GrammarChecker.checkDocument', () => {
  let provider: MockProvider
  let checker: GrammarChecker

  beforeEach(() => {
    provider = new MockProvider()
    checker = new GrammarChecker(provider, makeConfig())
  })

  it('uses per-issue strategy for small documents', async () => {
    provider.check.mockResolvedValue(NO_ISSUES_JSON)
    const doc = makeTextDocument('Short text.')  // < 100 chars

    const result = await checker.checkDocument(doc as never)
    expect(result.located).toBeDefined()
    expect(result.fullCorrected).toBeUndefined()
    expect(provider.check).toHaveBeenCalledOnce()
  })

  it('uses full-doc strategy for large documents', async () => {
    provider.check.mockResolvedValue('Corrected large text.')
    // Construct a document > threshold (100 chars)
    const doc = makeTextDocument('x'.repeat(200))

    const result = await checker.checkDocument(doc as never)
    expect(result.fullCorrected).toBeDefined()
    expect(result.located).toBeUndefined()
  })

  it('returns located issues when AI finds errors (per-issue)', async () => {
    provider.check.mockResolvedValue(ONE_ISSUE_JSON)
    const doc = makeTextDocument('I saw teh cat.')

    const result = await checker.checkDocument(doc as never)
    expect(result.located).toHaveLength(1)
    expect(result.located![0].issue.original).toBe('teh')
  })

  it('passes the resolved system prompt to provider.check', async () => {
    provider.check.mockResolvedValue(NO_ISSUES_JSON)
    const doc = makeTextDocument('short')

    await checker.checkDocument(doc as never)

    const [systemPrompt, userText] = provider.check.mock.calls[0]
    expect(systemPrompt).toContain('American English')  // ${LANG} resolved
    expect(userText).toBe('short')
  })

  it('propagates provider errors', async () => {
    provider.check.mockRejectedValue(new Error('API timeout'))
    const doc = makeTextDocument('short text')

    await expect(checker.checkDocument(doc as never)).rejects.toThrow('API timeout')
  })
})

// ─── checkSelection ───────────────────────────────────────────────────────────

describe('GrammarChecker.checkSelection', () => {
  let provider: MockProvider
  let checker: GrammarChecker

  beforeEach(() => {
    provider = new MockProvider()
    checker = new GrammarChecker(provider, makeConfig())
  })

  it('sends only the selected text to the provider', async () => {
    provider.check.mockResolvedValue(NO_ISSUES_JSON)
    const doc = makeTextDocument('Hello world goodbye')
    // Select "world"
    const sel = new Selection(new Position(0, 6), new Position(0, 11))

    await checker.checkSelection(doc as never, sel)

    const [, userText] = provider.check.mock.calls[0]
    expect(userText).toBe('world')
  })

  it('returns empty located array for an empty selection text', async () => {
    const doc = makeTextDocument('')
    const sel = new Selection(new Position(0, 0), new Position(0, 0))

    const result = await checker.checkSelection(doc as never, sel)
    expect(result.located).toEqual([])
    expect(provider.check).not.toHaveBeenCalled()
  })

  it('always uses per-issue strategy even for large selections', async () => {
    provider.check.mockResolvedValue(NO_ISSUES_JSON)
    const content = 'a'.repeat(500)
    const doc = makeTextDocument(content)
    const sel = new Selection(new Position(0, 0), new Position(0, 500))

    const result = await checker.checkSelection(doc as never, sel)
    expect(result.located).toBeDefined()
    expect(result.fullCorrected).toBeUndefined()
  })
})

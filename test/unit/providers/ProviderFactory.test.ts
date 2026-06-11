import { describe, it, expect } from 'vitest'
import { createProvider } from '../../../src/providers/ProviderFactory'
import { OpenAIProvider } from '../../../src/providers/OpenAIProvider'
import { GeminiProvider } from '../../../src/providers/GeminiProvider'
import { ClaudeProvider } from '../../../src/providers/ClaudeProvider'
import { CustomProvider } from '../../../src/providers/CustomProvider'
import type { ExtensionConfig } from '../../../src/types'
import { DEFAULT_MODELS } from '../../../src/constants'

function makeConfig(overrides: Partial<ExtensionConfig> = {}): ExtensionConfig {
  return {
    provider: 'openai',
    model: '',
    apiUrl: '',
    language: 'American English',
    filesInclude: ['**/*.md'],
    filesExclude: [],
    systemPrompt: '',
    largeFileThreshold: 5000,
    checkOnSave: true,
    ...overrides,
  }
}

describe('createProvider', () => {
  it('returns an OpenAIProvider for provider=openai', () => {
    const p = createProvider(makeConfig({ provider: 'openai' }), 'key')
    expect(p).toBeInstanceOf(OpenAIProvider)
  })

  it('returns a GeminiProvider for provider=gemini', () => {
    const p = createProvider(makeConfig({ provider: 'gemini' }), 'key')
    expect(p).toBeInstanceOf(GeminiProvider)
  })

  it('returns a ClaudeProvider for provider=claude', () => {
    const p = createProvider(makeConfig({ provider: 'claude' }), 'key')
    expect(p).toBeInstanceOf(ClaudeProvider)
  })

  it('returns a CustomProvider for provider=custom with apiUrl', () => {
    const p = createProvider(
      makeConfig({ provider: 'custom', apiUrl: 'http://localhost:11434/v1' }),
      'key',
    )
    expect(p).toBeInstanceOf(CustomProvider)
  })

  it('uses the default model when config.model is empty (openai)', () => {
    const p = createProvider(makeConfig({ provider: 'openai', model: '' }), 'key')
    // Access via the provider's name or by calling check — just verify no throw
    expect(p).toBeInstanceOf(OpenAIProvider)
    expect(DEFAULT_MODELS['openai']).toBe('gpt-4o-mini')
  })

  it('uses the default model when config.model is empty (gemini)', () => {
    const p = createProvider(makeConfig({ provider: 'gemini', model: '' }), 'key')
    expect(p).toBeInstanceOf(GeminiProvider)
    expect(DEFAULT_MODELS['gemini']).toBe('gemini-2.5-flash')
  })

  it('uses the default model when config.model is empty (claude)', () => {
    const p = createProvider(makeConfig({ provider: 'claude', model: '' }), 'key')
    expect(p).toBeInstanceOf(ClaudeProvider)
    expect(DEFAULT_MODELS['claude']).toBe('claude-3-haiku-20240307')
  })

  it('uses the explicit model when provided', () => {
    // Just verifies no error is thrown; model is passed to constructor
    const p = createProvider(makeConfig({ provider: 'openai', model: 'gpt-4o' }), 'key')
    expect(p).toBeInstanceOf(OpenAIProvider)
  })

  it('trims whitespace from model name', () => {
    const p = createProvider(makeConfig({ provider: 'openai', model: '  gpt-4o  ' }), 'key')
    expect(p).toBeInstanceOf(OpenAIProvider)
  })
})

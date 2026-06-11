import { describe, it, expect } from 'vitest'
import {
  applyTemplate,
  buildPerIssueSystemPrompt,
  buildFullDocSystemPrompt,
} from '../../../src/checker/PromptBuilder'
import { DEFAULT_PER_ISSUE_PROMPT, DEFAULT_FULL_DOC_PROMPT } from '../../../src/constants'
import type { ExtensionConfig } from '../../../src/types'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeConfig(overrides: Partial<ExtensionConfig> = {}): ExtensionConfig {
  return {
    provider: 'openai',
    model: '',
    apiUrl: '',
    language: 'American English',
    filesInclude: ['**/*.md'],
    filesExclude: [],
    systemPrompt: DEFAULT_PER_ISSUE_PROMPT,
    largeFileThreshold: 5000,
    checkOnSave: true,
    ...overrides,
  }
}

// ─── applyTemplate ────────────────────────────────────────────────────────────

describe('applyTemplate', () => {
  it('substitutes a single variable', () => {
    const result = applyTemplate('Check ${LANG} grammar.', { LANG: 'British English' })
    expect(result).toBe('Check British English grammar.')
  })

  it('substitutes the same variable multiple times', () => {
    const result = applyTemplate('${LANG} is ${LANG}.', { LANG: 'English' })
    expect(result).toBe('English is English.')
  })

  it('substitutes multiple different variables', () => {
    const result = applyTemplate('${A} and ${B}', { A: 'foo', B: 'bar' })
    expect(result).toBe('foo and bar')
  })

  it('leaves unknown variables untouched', () => {
    const result = applyTemplate('Hello ${UNKNOWN}', { LANG: 'en' })
    expect(result).toBe('Hello ${UNKNOWN}')
  })

  it('handles empty template gracefully', () => {
    expect(applyTemplate('', { LANG: 'en' })).toBe('')
  })

  it('handles empty vars map gracefully', () => {
    expect(applyTemplate('Hello ${LANG}', {})).toBe('Hello ${LANG}')
  })
})

// ─── buildPerIssueSystemPrompt ────────────────────────────────────────────────

describe('buildPerIssueSystemPrompt', () => {
  it('replaces ${LANG} with the configured language', () => {
    const config = makeConfig({ language: 'British English' })
    const prompt = buildPerIssueSystemPrompt(config)
    expect(prompt).toContain('British English')
    expect(prompt).not.toContain('${LANG}')
  })

  it('uses the custom systemPrompt when set', () => {
    const config = makeConfig({
      language: 'Australian English',
      systemPrompt: 'Check ${LANG} spelling only.',
    })
    const prompt = buildPerIssueSystemPrompt(config)
    expect(prompt).toBe('Check Australian English spelling only.')
  })

  it('no leftover ${LANG} placeholders in default prompt', () => {
    const prompt = buildPerIssueSystemPrompt(makeConfig())
    expect(prompt).not.toMatch(/\$\{LANG\}/)
  })
})

// ─── buildFullDocSystemPrompt ─────────────────────────────────────────────────

describe('buildFullDocSystemPrompt', () => {
  it('replaces ${LANG} in the default full-doc prompt', () => {
    const prompt = buildFullDocSystemPrompt('Canadian English')
    expect(prompt).toContain('Canadian English')
    expect(prompt).not.toContain('${LANG}')
  })

  it('accepts an optional custom template', () => {
    const prompt = buildFullDocSystemPrompt('British English', 'Fix ${LANG} only.')
    expect(prompt).toBe('Fix British English only.')
  })

  it('falls back to DEFAULT_FULL_DOC_PROMPT when no template given', () => {
    const prompt = buildFullDocSystemPrompt('American English')
    // Should contain key phrasing from the default prompt
    expect(prompt).toContain('American English')
    expect(DEFAULT_FULL_DOC_PROMPT).toContain('${LANG}')
    // After substitution the placeholder is gone
    expect(prompt).not.toContain('${LANG}')
  })
})

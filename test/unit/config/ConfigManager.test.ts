import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ConfigManager } from '../../../src/config/ConfigManager'
import { workspace, languages, makeTextDocument } from '../../__mocks__/vscode'
import { SECRET_KEYS, DEFAULT_PER_ISSUE_PROMPT } from '../../../src/constants'
import type { ProviderName } from '../../../src/types'

// ─── SecretStorage mock ───────────────────────────────────────────────────────

function makeSecrets(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial))
  return {
    get: vi.fn((key: string) => Promise.resolve(store.get(key))),
    store: vi.fn((key: string, val: string) => {
      store.set(key, val)
      return Promise.resolve()
    }),
    delete: vi.fn((key: string) => {
      store.delete(key)
      return Promise.resolve()
    }),
    onDidChange: vi.fn(),
  }
}

// ─── getConfig ────────────────────────────────────────────────────────────────

describe('ConfigManager.getConfig', () => {
  beforeEach(() => vi.clearAllMocks())

  it('reads provider from workspace configuration', () => {
    workspace.getConfiguration.mockReturnValue({
      get: vi.fn((key: string, def: unknown) => (key === 'provider' ? 'gemini' : def)),
    })

    const cm = new ConfigManager(makeSecrets() as never)
    expect(cm.getConfig().provider).toBe('gemini')
  })

  it('returns defaults when settings are not set', () => {
    // Default mock returns the `def` argument
    workspace.getConfiguration.mockReturnValue({
      get: vi.fn((_key: string, def: unknown) => def),
    })

    const cm = new ConfigManager(makeSecrets() as never)
    const cfg = cm.getConfig()

    expect(cfg.provider).toBe('openai')
    expect(cfg.model).toBe('')
    expect(cfg.language).toBe('American English')
    expect(cfg.checkOnSave).toBe(true)
    expect(cfg.largeFileThreshold).toBe(5000)
    expect(cfg.filesInclude).toContain('**/*.md')
  })

  it('uses DEFAULT_PER_ISSUE_PROMPT when prompt setting is empty', () => {
    workspace.getConfiguration.mockReturnValue({
      get: vi.fn((key: string, def: unknown) => (key === 'prompt' ? '' : def)),
    })

    const cm = new ConfigManager(makeSecrets() as never)
    expect(cm.getConfig().systemPrompt).toBe(DEFAULT_PER_ISSUE_PROMPT)
  })

  it('uses the custom prompt when set', () => {
    workspace.getConfiguration.mockReturnValue({
      get: vi.fn((key: string, def: unknown) => (key === 'prompt' ? 'Custom prompt.' : def)),
    })

    const cm = new ConfigManager(makeSecrets() as never)
    expect(cm.getConfig().systemPrompt).toBe('Custom prompt.')
  })
})

// ─── API key (SecretStorage) ──────────────────────────────────────────────────

describe('ConfigManager API key management', () => {
  const providers: ProviderName[] = ['openai', 'gemini', 'claude', 'custom']

  it.each(providers)('getApiKey returns the stored secret for %s', async (provider) => {
    const secrets = makeSecrets({ [SECRET_KEYS[provider]]: 'secret-abc' })
    const cm = new ConfigManager(secrets as never)
    expect(await cm.getApiKey(provider)).toBe('secret-abc')
  })

  it('getApiKey returns empty string when no key is stored', async () => {
    const secrets = makeSecrets()
    const cm = new ConfigManager(secrets as never)
    expect(await cm.getApiKey('openai')).toBe('')
  })

  it('setApiKey stores the key under the correct secret key', async () => {
    const secrets = makeSecrets()
    const cm = new ConfigManager(secrets as never)
    await cm.setApiKey('openai', 'sk-new')
    expect(secrets.store).toHaveBeenCalledWith(SECRET_KEYS['openai'], 'sk-new')
  })

  it('deleteApiKey removes the key from SecretStorage', async () => {
    const secrets = makeSecrets({ [SECRET_KEYS['claude']]: 'existing' })
    const cm = new ConfigManager(secrets as never)
    await cm.deleteApiKey('claude')
    expect(secrets.delete).toHaveBeenCalledWith(SECRET_KEYS['claude'])
  })
})

// ─── isFileIncluded ───────────────────────────────────────────────────────────

describe('ConfigManager.isFileIncluded', () => {
  beforeEach(() => vi.clearAllMocks())

  function makeConfig(include: string[], exclude: string[]) {
    workspace.getConfiguration.mockReturnValue({
      get: vi.fn((key: string, def: unknown) => {
        if (key === 'files.include') return include
        if (key === 'files.exclude') return exclude
        return def
      }),
    })
  }

  it('returns true when document matches an include pattern', () => {
    makeConfig(['**/*.md'], [])
    languages.match.mockReturnValue(5)

    const cm = new ConfigManager(makeSecrets() as never)
    const doc = makeTextDocument('# Hello', 'markdown')
    expect(cm.isFileIncluded(doc as never)).toBe(true)
  })

  it('returns false when document matches an exclude pattern', () => {
    makeConfig(['**/*.md'], ['**/node_modules/**'])
    // First call (exclude check) returns > 0 → excluded
    languages.match.mockReturnValue(5)

    const cm = new ConfigManager(makeSecrets() as never)
    const doc = makeTextDocument('text', 'markdown')
    expect(cm.isFileIncluded(doc as never)).toBe(false)
  })

  it('returns false when document does not match any include pattern', () => {
    makeConfig(['**/*.md'], [])
    languages.match.mockReturnValue(0) // no match

    const cm = new ConfigManager(makeSecrets() as never)
    const doc = makeTextDocument('text', 'plaintext')
    expect(cm.isFileIncluded(doc as never)).toBe(false)
  })

  it('exclude takes priority over include', () => {
    makeConfig(['**/*.md'], ['**/*.md']) // same pattern in both
    // match always returns 5, so exclude fires first
    languages.match.mockReturnValue(5)

    const cm = new ConfigManager(makeSecrets() as never)
    const doc = makeTextDocument('text', 'markdown')
    expect(cm.isFileIncluded(doc as never)).toBe(false)
  })

  it('returns true when exclude list is empty and include matches', () => {
    makeConfig(['**/*.md'], [])
    // Exclude array is empty so the some() call never fires;
    // include match returns > 0
    languages.match.mockImplementation(() => 5)

    const cm = new ConfigManager(makeSecrets() as never)
    const doc = makeTextDocument('text', 'markdown')
    expect(cm.isFileIncluded(doc as never)).toBe(true)
  })
})

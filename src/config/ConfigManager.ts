import * as vscode from 'vscode'
import { ExtensionConfig, ProviderName } from '../types'
import {
  CONFIG_KEY,
  DEFAULT_PER_ISSUE_PROMPT,
  LARGE_FILE_THRESHOLD,
  SECRET_KEYS,
} from '../constants'

export class ConfigManager {
  constructor(private readonly secrets: vscode.SecretStorage) {}

  // ─── Config reading ──────────────────────────────────────────────────────

  getConfig(): ExtensionConfig {
    const cfg = vscode.workspace.getConfiguration(CONFIG_KEY)
    return {
      provider: cfg.get<ProviderName>('provider', 'openai'),
      model: cfg.get<string>('model', ''),
      apiUrl: cfg.get<string>('apiUrl', ''),
      language: cfg.get<string>('language', 'American English'),
      filesInclude: cfg.get<string[]>('files.include', ['**/*.md', '**/*.mdx']),
      filesExclude: cfg.get<string[]>('files.exclude', ['**/node_modules/**']),
      systemPrompt: cfg.get<string>('prompt', '') || DEFAULT_PER_ISSUE_PROMPT,
      largeFileThreshold: cfg.get<number>('largeFileThreshold', LARGE_FILE_THRESHOLD),
      checkOnSave: cfg.get<boolean>('checkOnSave', true),
    }
  }

  // ─── API key (SecretStorage) ─────────────────────────────────────────────

  async getApiKey(provider: ProviderName): Promise<string> {
    return (await this.secrets.get(SECRET_KEYS[provider])) ?? ''
  }

  async setApiKey(provider: ProviderName, key: string): Promise<void> {
    await this.secrets.store(SECRET_KEYS[provider], key)
  }

  async deleteApiKey(provider: ProviderName): Promise<void> {
    await this.secrets.delete(SECRET_KEYS[provider])
  }

  // ─── File matching ───────────────────────────────────────────────────────

  /**
   * Returns true when `document` matches the configured include patterns and
   * does NOT match any exclude pattern.
   */
  isFileIncluded(document: vscode.TextDocument): boolean {
    const { filesInclude, filesExclude } = this.getConfig()

    // Exclude takes priority
    const excluded = filesExclude.some(
      (pattern) => vscode.languages.match([{ pattern }], document) > 0,
    )
    if (excluded) return false

    return filesInclude.some(
      (pattern) => vscode.languages.match([{ pattern }], document) > 0,
    )
  }
}

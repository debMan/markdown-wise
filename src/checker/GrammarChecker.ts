import * as vscode from 'vscode'
import { BaseProvider } from '../providers/BaseProvider'
import { ExtensionConfig } from '../types'
import { buildPerIssueSystemPrompt, buildFullDocSystemPrompt } from './PromptBuilder'
import { parseIssues, locateIssues, LocatedIssue } from './ResponseParser'

export interface DocumentCheckResult {
  /** Populated for small files (per-issue strategy) */
  located?: LocatedIssue[]
  /** Populated for large files (full-doc strategy) */
  fullCorrected?: string
}

export class GrammarChecker {
  constructor(
    private readonly provider: BaseProvider,
    private readonly config: ExtensionConfig,
  ) {}

  /**
   * Check the entire document.  Strategy is chosen by file size:
   * - Small (≤ threshold): ask the AI for a per-issue JSON list → inline diagnostics.
   * - Large (> threshold): ask the AI to return a fully corrected document → diff view.
   */
  async checkDocument(document: vscode.TextDocument): Promise<DocumentCheckResult> {
    const text = document.getText()

    if (text.length > this.config.largeFileThreshold) {
      const corrected = await this.fullDocCheck(text)
      return { fullCorrected: corrected }
    }

    const located = await this.perIssueCheck(text, document)
    return { located }
  }

  /**
   * Check only the selected range of text.
   * Always uses the per-issue strategy regardless of selection length.
   */
  async checkSelection(
    document: vscode.TextDocument,
    selection: vscode.Selection,
  ): Promise<DocumentCheckResult> {
    const text = document.getText(selection)
    if (!text.trim()) return { located: [] }

    const located = await this.perIssueCheck(text, document)
    return { located }
  }

  // ─── Private helpers ────────────────────────────────────────────────────

  private async perIssueCheck(
    text: string,
    document: vscode.TextDocument,
  ): Promise<LocatedIssue[]> {
    const systemPrompt = buildPerIssueSystemPrompt(this.config)
    const raw = await this.provider.check(systemPrompt, text)
    const issues = parseIssues(raw)
    return locateIssues(issues, document)
  }

  private async fullDocCheck(text: string): Promise<string> {
    const systemPrompt = buildFullDocSystemPrompt(this.config.language)
    return this.provider.check(systemPrompt, text)
  }
}

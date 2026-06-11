// ─── Provider ────────────────────────────────────────────────────────────────

export type ProviderName = 'openai' | 'gemini' | 'claude' | 'custom'

// ─── Issues ──────────────────────────────────────────────────────────────────

export type IssueType = 'grammar' | 'spelling' | 'symbol'

/**
 * A single grammar/spelling/symbol issue returned by the AI, before it is
 * mapped to a document position. The `original` field is the verbatim text
 * that should be found in the document; `suggestion` is what it should become.
 */
export interface GrammarIssue {
  /** Exact text to search for in the document */
  original: string
  /** Replacement text */
  suggestion: string
  /** Human-readable description shown in the hover tooltip */
  message: string
  /** Category of the issue */
  type: IssueType
}

// ─── Check results ───────────────────────────────────────────────────────────

export interface PerIssueResult {
  strategy: 'per-issue'
  issues: GrammarIssue[]
}

export interface FullDocResult {
  strategy: 'full-doc'
  /** The fully-corrected document text returned by the AI */
  corrected: string
}

export type CheckResult = PerIssueResult | FullDocResult

// ─── Extension config (read from VS Code settings) ───────────────────────────

export interface ExtensionConfig {
  provider: ProviderName
  /** Model name; empty string = use provider default */
  model: string
  /** Base URL for the custom provider */
  apiUrl: string
  /** e.g. "American English" */
  language: string
  filesInclude: string[]
  filesExclude: string[]
  /** System-prompt template; may contain ${LANG} */
  systemPrompt: string
  /** Character count above which full-doc strategy is used */
  largeFileThreshold: number
  checkOnSave: boolean
}

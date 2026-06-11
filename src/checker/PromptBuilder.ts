import { ExtensionConfig } from '../types'
import { DEFAULT_FULL_DOC_PROMPT } from '../constants'

/**
 * Resolve template variables in a prompt string.
 *
 * Supported variables (case-sensitive, curly-brace syntax):
 *   ${LANG}       — language dialect from config  (e.g. "American English")
 *   ${TEXT}       — document or selection text     (injected by caller)
 *   ${SELECTION}  — alias for ${TEXT} when checking a selection
 */
export function applyTemplate(template: string, vars: Record<string, string>): string {
  return Object.entries(vars).reduce(
    (result, [key, value]) =>
      result.replace(new RegExp(`\\$\\{${key}\\}`, 'g'), value),
    template,
  )
}

/**
 * Build the resolved system prompt for the per-issue (small-file) strategy.
 * Only ${LANG} is substituted here; ${TEXT} is never injected into the system
 * prompt — it is always the user message.
 */
export function buildPerIssueSystemPrompt(config: ExtensionConfig): string {
  return applyTemplate(config.systemPrompt, {
    LANG: config.language,
  })
}

/**
 * Build the resolved system prompt for the full-document (large-file) strategy.
 */
export function buildFullDocSystemPrompt(language: string, template?: string): string {
  return applyTemplate(template ?? DEFAULT_FULL_DOC_PROMPT, {
    LANG: language,
  })
}

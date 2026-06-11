import { ProviderName } from './types'

export const EXTENSION_ID = 'markdown-wise'
export const DISPLAY_NAME = 'Markdown Wise'

// ─── Commands ─────────────────────────────────────────────────────────────────

export const COMMANDS = {
  CHECK_DOCUMENT: 'markdownWise.checkDocument',
  CHECK_SELECTION: 'markdownWise.checkSelection',
  FIX_ALL: 'markdownWise.fixAll',
  SET_API_KEY: 'markdownWise.setApiKey',
} as const

// ─── Settings ─────────────────────────────────────────────────────────────────

export const CONFIG_KEY = 'markdownWise'

/** SecretStorage key per provider */
export const SECRET_KEYS: Record<ProviderName, string> = {
  openai: 'markdownWise.apiKey.openai',
  gemini: 'markdownWise.apiKey.gemini',
  claude: 'markdownWise.apiKey.claude',
  custom: 'markdownWise.apiKey.custom',
}

/** Default model per provider (used when markdownWise.model is empty) */
export const DEFAULT_MODELS: Record<ProviderName, string> = {
  openai: 'gpt-4o-mini',
  gemini: 'gemini-2.5-flash',
  claude: 'claude-3-haiku-20240307',
  custom: '',
}

export const LARGE_FILE_THRESHOLD = 5000

// ─── Default prompts ──────────────────────────────────────────────────────────

/**
 * Per-issue system prompt (small files).
 * The AI must return a JSON object: { "issues": [...] }
 */
export const DEFAULT_PER_ISSUE_PROMPT = `\
You are a professional proofreader specialising in \${LANG} grammar, spelling, and punctuation.

Analyse the markdown text provided by the user and identify every language error.
Ignore:
- Content inside fenced code blocks (\`\`\`...\`\`\`) and inline code (\`...\`)
- URLs, file paths, and technical identifiers (e.g. variable names, CLI flags)

For each error provide:
- "original": the exact verbatim text as it appears (keep it as short as uniquely possible)
- "suggestion": the corrected replacement
- "message": a concise explanation (max 10 words)
- "type": one of "grammar", "spelling", or "symbol"

Symbol errors include: missing space after punctuation, wrong quote style, stray special characters, etc.

Respond ONLY with valid JSON — no markdown fences, no explanation text:
{"issues":[{"original":"...","suggestion":"...","message":"...","type":"..."}]}

If there are no errors respond with exactly: {"issues":[]}`

/**
 * Full-document system prompt (large files).
 * The AI rewrites the entire text and returns it verbatim (corrected).
 */
export const DEFAULT_FULL_DOC_PROMPT = `\
You are a professional proofreader specialising in \${LANG} grammar, spelling, and punctuation.

Fix every grammar, spelling, and symbol error in the markdown text provided.
Rules:
- Preserve ALL markdown syntax, headings, lists, links, images, and formatting
- Do NOT alter content inside fenced code blocks or inline code
- Do NOT rephrase, restructure, or change the meaning of any sentence
- Do NOT modify URLs, technical identifiers, or proper nouns
- Fix only genuine language errors

Return ONLY the corrected markdown. No preamble, no explanation, no wrapping fences.`

import * as vscode from 'vscode'
import { GrammarIssue, IssueType } from '../types'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface LocatedIssue {
  /** The range inside the document where `original` was found */
  range: vscode.Range
  /** VS Code Diagnostic ready to push to DiagnosticCollection */
  diagnostic: vscode.Diagnostic
  /** The original GrammarIssue (needed by code-action provider for the fix) */
  issue: GrammarIssue
}

// ─── Severity mapping ─────────────────────────────────────────────────────────

const SEVERITY: Record<IssueType, vscode.DiagnosticSeverity> = {
  grammar: vscode.DiagnosticSeverity.Warning,
  spelling: vscode.DiagnosticSeverity.Warning,
  symbol: vscode.DiagnosticSeverity.Information,
}

// ─── JSON parsing ─────────────────────────────────────────────────────────────

/**
 * Parse the raw AI response string into a list of GrammarIssues.
 * Tolerates extra whitespace, trailing text, or a missing outer object as long
 * as a JSON object with an "issues" array can be found somewhere in the string.
 */
export function parseIssues(raw: string): GrammarIssue[] {
  if (!raw.trim()) return []

  // Locate the first {...} block in the response
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) return []

  let parsed: unknown
  try {
    parsed = JSON.parse(raw.slice(start, end + 1))
  } catch {
    return []
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !Array.isArray((parsed as Record<string, unknown>).issues)
  ) {
    return []
  }

  const raw_issues = (parsed as { issues: unknown[] }).issues

  return raw_issues.filter(isValidIssue)
}

function isValidIssue(item: unknown): item is GrammarIssue {
  if (typeof item !== 'object' || item === null) return false
  const i = item as Record<string, unknown>
  return (
    typeof i.original === 'string' &&
    i.original.length > 0 &&
    typeof i.suggestion === 'string' &&
    typeof i.message === 'string' &&
    typeof i.type === 'string' &&
    ['grammar', 'spelling', 'symbol'].includes(i.type)
  )
}

// ─── Document location ────────────────────────────────────────────────────────

/**
 * Walk the document text to find every occurrence of each issue's `original`
 * text, then emit a Diagnostic + LocatedIssue for each hit.
 *
 * Strategy: plain substring search.  This is intentional — asking the AI to
 * provide character-precise positions is unreliable.  Instead we ask for the
 * verbatim problematic text and locate it ourselves.
 */
export function locateIssues(
  issues: GrammarIssue[],
  document: vscode.TextDocument,
): LocatedIssue[] {
  const text = document.getText()
  const result: LocatedIssue[] = []

  for (const issue of issues) {
    if (!issue.original || issue.original === issue.suggestion) continue

    let searchFrom = 0

    while (searchFrom < text.length) {
      const index = text.indexOf(issue.original, searchFrom)
      if (index === -1) break

      const start = document.positionAt(index)
      const end = document.positionAt(index + issue.original.length)
      const range = new vscode.Range(start, end)

      const severity = SEVERITY[issue.type] ?? vscode.DiagnosticSeverity.Warning
      const diagnostic = new vscode.Diagnostic(range, issue.message, severity)
      diagnostic.source = 'Markdown Wise'
      diagnostic.code = issue.type

      result.push({ range, diagnostic, issue })
      searchFrom = index + issue.original.length
    }
  }

  return result
}

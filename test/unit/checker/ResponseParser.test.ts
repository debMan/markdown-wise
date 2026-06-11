import { describe, it, expect } from 'vitest'
import { parseIssues, locateIssues } from '../../../src/checker/ResponseParser'
import { makeTextDocument, DiagnosticSeverity } from '../../__mocks__/vscode'
import type { GrammarIssue } from '../../../src/types'

// ─── parseIssues ──────────────────────────────────────────────────────────────

describe('parseIssues', () => {
  it('parses a well-formed JSON response', () => {
    const raw = JSON.stringify({
      issues: [
        { original: 'teh', suggestion: 'the', message: 'Misspelled word', type: 'spelling' },
        { original: 'word,next', suggestion: 'word, next', message: 'Missing space', type: 'symbol' },
      ],
    })
    const issues = parseIssues(raw)
    expect(issues).toHaveLength(2)
    expect(issues[0].original).toBe('teh')
    expect(issues[1].type).toBe('symbol')
  })

  it('returns empty array for empty issues list', () => {
    expect(parseIssues('{"issues":[]}')).toEqual([])
  })

  it('tolerates leading/trailing text around the JSON object', () => {
    const raw = 'Here is the result:\n{"issues":[{"original":"a","suggestion":"b","message":"m","type":"grammar"}]}\nDone.'
    const issues = parseIssues(raw)
    expect(issues).toHaveLength(1)
  })

  it('strips markdown code fences before parsing', () => {
    const raw = '```json\n{"issues":[]}\n```'
    // The parser looks for first { ... last }, so fences are naturally stripped
    const issues = parseIssues(raw)
    expect(issues).toEqual([])
  })

  it('returns empty array for completely invalid JSON', () => {
    expect(parseIssues('not json at all')).toEqual([])
  })

  it('returns empty array for empty string', () => {
    expect(parseIssues('')).toEqual([])
  })

  it('filters out issues missing required fields', () => {
    const raw = JSON.stringify({
      issues: [
        { original: 'ok', suggestion: 'OK', message: 'valid', type: 'grammar' },
        { suggestion: 'missing original', message: 'm', type: 'grammar' },  // invalid
        { original: '', suggestion: 'x', message: 'm', type: 'spelling' },  // empty original
        { original: 'x', suggestion: 'X', message: 'm', type: 'unknown' }, // bad type
      ],
    })
    const issues = parseIssues(raw)
    expect(issues).toHaveLength(1)
    expect(issues[0].original).toBe('ok')
  })

  it('accepts all three valid issue types', () => {
    const raw = JSON.stringify({
      issues: [
        { original: 'a', suggestion: 'A', message: 'm', type: 'grammar' },
        { original: 'b', suggestion: 'B', message: 'm', type: 'spelling' },
        { original: 'c', suggestion: 'C', message: 'm', type: 'symbol' },
      ],
    })
    const issues = parseIssues(raw)
    expect(issues).toHaveLength(3)
  })
})

// ─── locateIssues ─────────────────────────────────────────────────────────────

describe('locateIssues', () => {
  const ISSUES: GrammarIssue[] = [
    { original: 'teh', suggestion: 'the', message: 'Misspelling', type: 'spelling' },
  ]

  it('finds a single occurrence on line 0', () => {
    const doc = makeTextDocument('I saw teh cat.')
    const located = locateIssues(ISSUES, doc as never)
    expect(located).toHaveLength(1)
    expect(located[0].range.start.line).toBe(0)
    expect(located[0].range.start.character).toBe(6) // index of 'teh'
    expect(located[0].range.end.character).toBe(9)
  })

  it('finds multiple occurrences of the same original', () => {
    const doc = makeTextDocument('teh quick teh fox')
    const located = locateIssues(ISSUES, doc as never)
    expect(located).toHaveLength(2)
    expect(located[0].range.start.character).toBe(0)
    expect(located[1].range.start.character).toBe(10)
  })

  it('correctly locates text on a non-first line', () => {
    const doc = makeTextDocument('First line\nSecond teh line')
    const located = locateIssues(ISSUES, doc as never)
    expect(located).toHaveLength(1)
    expect(located[0].range.start.line).toBe(1)
    expect(located[0].range.start.character).toBe(7) // 'Second ' = 7 chars
  })

  it('emits a Diagnostic with the correct message and severity', () => {
    const doc = makeTextDocument('teh')
    const located = locateIssues(ISSUES, doc as never)
    expect(located[0].diagnostic.message).toBe('Misspelling')
    expect(located[0].diagnostic.severity).toBe(DiagnosticSeverity.Warning)
    expect(located[0].diagnostic.source).toBe('Markdown Wise')
    expect(located[0].diagnostic.code).toBe('spelling')
  })

  it('uses Information severity for symbol issues', () => {
    const symbolIssue: GrammarIssue[] = [
      { original: 'word,next', suggestion: 'word, next', message: 'Missing space', type: 'symbol' },
    ]
    const doc = makeTextDocument('word,next sentence.')
    const located = locateIssues(symbolIssue, doc as never)
    expect(located[0].diagnostic.severity).toBe(DiagnosticSeverity.Information)
  })

  it('returns empty array when original not found in document', () => {
    const doc = makeTextDocument('everything is correct here')
    const located = locateIssues(ISSUES, doc as never)
    expect(located).toHaveLength(0)
  })

  it('skips issues where original equals suggestion (no-op fixes)', () => {
    const noOpIssue: GrammarIssue[] = [
      { original: 'same', suggestion: 'same', message: 'No change', type: 'grammar' },
    ]
    const doc = makeTextDocument('same text')
    expect(locateIssues(noOpIssue, doc as never)).toHaveLength(0)
  })

  it('returns empty array for empty issues list', () => {
    const doc = makeTextDocument('some text')
    expect(locateIssues([], doc as never)).toHaveLength(0)
  })

  it('the issue reference on LocatedIssue matches the original GrammarIssue', () => {
    const doc = makeTextDocument('teh')
    const located = locateIssues(ISSUES, doc as never)
    expect(located[0].issue).toBe(ISSUES[0])
  })
})

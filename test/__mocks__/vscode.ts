/**
 * Minimal hand-rolled mock of the 'vscode' module for use in vitest unit tests.
 * Only the surface area actually used by src/ is implemented.
 */

// ─── Enums ────────────────────────────────────────────────────────────────────

export enum DiagnosticSeverity {
  Error = 0,
  Warning = 1,
  Information = 2,
  Hint = 3,
}

export enum StatusBarAlignment {
  Left = 1,
  Right = 2,
}

// ─── Position ─────────────────────────────────────────────────────────────────

export class Position {
  constructor(
    public readonly line: number,
    public readonly character: number,
  ) {}

  compareTo(other: Position): number {
    if (this.line !== other.line) return this.line - other.line
    return this.character - other.character
  }

  isBefore(other: Position): boolean {
    return this.compareTo(other) < 0
  }

  isAfter(other: Position): boolean {
    return this.compareTo(other) > 0
  }

  isEqual(other: Position): boolean {
    return this.compareTo(other) === 0
  }

  translate(lineDelta = 0, characterDelta = 0): Position {
    return new Position(this.line + lineDelta, this.character + characterDelta)
  }
}

// ─── Range ────────────────────────────────────────────────────────────────────

export class Range {
  constructor(
    public readonly start: Position,
    public readonly end: Position,
  ) {}

  get isEmpty(): boolean {
    return this.start.isEqual(this.end)
  }

  contains(posOrRange: Position | Range): boolean {
    if (posOrRange instanceof Position) {
      return !posOrRange.isBefore(this.start) && !posOrRange.isAfter(this.end)
    }
    return (
      !posOrRange.start.isBefore(this.start) && !posOrRange.end.isAfter(this.end)
    )
  }
}

// ─── Selection (extends Range) ────────────────────────────────────────────────

export class Selection extends Range {
  constructor(
    public readonly anchor: Position,
    public readonly active: Position,
  ) {
    super(anchor, active)
  }

  get isReversed(): boolean {
    return this.active.isBefore(this.anchor)
  }
}

// ─── Diagnostic ───────────────────────────────────────────────────────────────

export class Diagnostic {
  public source?: string
  public code?: string | number | { value: string | number; target: Uri }
  public tags?: number[]

  constructor(
    public readonly range: Range,
    public readonly message: string,
    public readonly severity: DiagnosticSeverity = DiagnosticSeverity.Warning,
  ) {}
}

// ─── CodeActionKind ───────────────────────────────────────────────────────────

export class CodeActionKind {
  static readonly Empty = new CodeActionKind('')
  static readonly QuickFix = new CodeActionKind('quickfix')
  static readonly Refactor = new CodeActionKind('refactor')
  static readonly Source = new CodeActionKind('source')

  constructor(public readonly value: string) {}

  append(parts: string): CodeActionKind {
    return new CodeActionKind(`${this.value}.${parts}`)
  }

  contains(other: CodeActionKind): boolean {
    return other.value === this.value || other.value.startsWith(`${this.value}.`)
  }
}

// ─── CodeAction ───────────────────────────────────────────────────────────────

export class CodeAction {
  public edit?: WorkspaceEdit
  public diagnostics?: Diagnostic[]
  public isPreferred?: boolean
  public command?: { title: string; command: string; arguments?: unknown[] }

  constructor(
    public readonly title: string,
    public readonly kind?: CodeActionKind,
  ) {}
}

// ─── WorkspaceEdit ────────────────────────────────────────────────────────────

export class WorkspaceEdit {
  private readonly _edits: Array<{ uri: Uri; range: Range; newText: string }> = []

  replace(uri: Uri, range: Range, newText: string): void {
    this._edits.push({ uri, range, newText })
  }

  get(uri: Uri): Array<{ range: Range; newText: string }> {
    return this._edits
      .filter((e) => e.uri.toString() === uri.toString())
      .map(({ range, newText }) => ({ range, newText }))
  }

  get size(): number {
    return this._edits.length
  }
}

// ─── Uri ──────────────────────────────────────────────────────────────────────

export class Uri {
  private constructor(
    public readonly scheme: string,
    public readonly authority: string,
    public readonly path: string,
    public readonly query: string,
    public readonly fragment: string,
  ) {}

  static file(path: string): Uri {
    return new Uri('file', '', path, '', '')
  }

  static parse(value: string): Uri {
    return new Uri('file', '', value, '', '')
  }

  with(change: Partial<{ scheme: string; path: string; query: string }>): Uri {
    return new Uri(
      change.scheme ?? this.scheme,
      this.authority,
      change.path ?? this.path,
      change.query ?? this.query,
      this.fragment,
    )
  }

  toString(): string {
    return `${this.scheme}://${this.authority}${this.path}`
  }
}

// ─── ThemeColor ───────────────────────────────────────────────────────────────

export class ThemeColor {
  constructor(public readonly id: string) {}
}

// ─── TextDocument helper ──────────────────────────────────────────────────────

/**
 * Factory function — returns a TextDocument-shaped object suitable for passing
 * to ResponseParser.locateIssues() and GrammarChecker in tests.
 */
export function makeTextDocument(content: string, languageId = 'markdown') {
  const lines = content.split('\n')

  function positionAt(offset: number): Position {
    let remaining = offset
    for (let l = 0; l < lines.length; l++) {
      const lineLen = lines[l].length + 1 // +1 for the '\n'
      if (remaining < lineLen || l === lines.length - 1) {
        return new Position(l, Math.min(remaining, lines[l].length))
      }
      remaining -= lineLen
    }
    return new Position(lines.length - 1, lines[lines.length - 1].length)
  }

  function offsetAt(position: Position): number {
    let offset = 0
    for (let l = 0; l < position.line; l++) {
      offset += lines[l].length + 1
    }
    return offset + position.character
  }

  const uri = Uri.file(`/test/fixture.${languageId}`)

  return {
    uri,
    languageId,
    fileName: uri.path,
    getText(range?: Range): string {
      if (!range) return content
      return content.slice(offsetAt(range.start), offsetAt(range.end))
    },
    positionAt,
    offsetAt,
    lineAt(lineOrPos: number | Position) {
      const n = typeof lineOrPos === 'number' ? lineOrPos : lineOrPos.line
      return { text: lines[n] ?? '', lineNumber: n }
    },
  }
}

// ─── VS Code namespace stubs ──────────────────────────────────────────────────

export const languages = {
  createDiagnosticCollection: vi.fn(() => ({
    set: vi.fn(),
    delete: vi.fn(),
    clear: vi.fn(),
    dispose: vi.fn(),
    forEach: vi.fn(),
  })),
  match: vi.fn(() => 5),
  registerCodeActionsProvider: vi.fn(() => ({ dispose: vi.fn() })),
}

export const workspace = {
  getConfiguration: vi.fn(() => ({
    get: vi.fn(<T>(key: string, def: T) => def),
  })),
  onDidSaveTextDocument: vi.fn(() => ({ dispose: vi.fn() })),
  onDidCloseTextDocument: vi.fn(() => ({ dispose: vi.fn() })),
  applyEdit: vi.fn(() => Promise.resolve(true)),
  asRelativePath: vi.fn((uri: Uri | string) =>
    typeof uri === 'string' ? uri : uri.path,
  ),
}

export const window = {
  activeTextEditor: undefined as
    | { document: ReturnType<typeof makeTextDocument>; selection: Selection }
    | undefined,
  createStatusBarItem: vi.fn(() => ({
    text: '',
    tooltip: '',
    command: '',
    backgroundColor: undefined,
    show: vi.fn(),
    hide: vi.fn(),
    dispose: vi.fn(),
  })),
  onDidChangeActiveTextEditor: vi.fn(() => ({ dispose: vi.fn() })),
  showInformationMessage: vi.fn(() => Promise.resolve(undefined)),
  showWarningMessage: vi.fn(() => Promise.resolve(undefined)),
  showErrorMessage: vi.fn(() => Promise.resolve(undefined)),
  showInputBox: vi.fn(() => Promise.resolve(undefined)),
}

export const commands = {
  registerCommand: vi.fn((_id: string, _handler: unknown) => ({ dispose: vi.fn() })),
  executeCommand: vi.fn(() => Promise.resolve()),
}

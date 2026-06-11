import * as vscode from 'vscode'
import { DiagnosticsManager } from './DiagnosticsManager'

/**
 * Provides "Fix: <suggestion>" quick-fix actions for every Markdown Wise
 * diagnostic in the current selection / cursor range.
 */
export class MarkdownWiseCodeActionProvider implements vscode.CodeActionProvider {
  static readonly metadata: vscode.CodeActionProviderMetadata = {
    providedCodeActionKinds: [vscode.CodeActionKind.QuickFix],
  }

  constructor(private readonly diagnostics: DiagnosticsManager) {}

  provideCodeActions(
    document: vscode.TextDocument,
    _range: vscode.Range | vscode.Selection,
    context: vscode.CodeActionContext,
  ): vscode.CodeAction[] {
    const located = this.diagnostics.getLocated(document.uri)
    const actions: vscode.CodeAction[] = []

    for (const diag of context.diagnostics) {
      // Match by object identity — each Diagnostic stored in DiagnosticsManager
      // is the exact same object reference that VS Code passes back here.
      const match = located.find((l) => l.diagnostic === diag)
      if (!match) continue

      const action = new vscode.CodeAction(
        `Fix: "${match.issue.suggestion}"`,
        vscode.CodeActionKind.QuickFix,
      )
      action.diagnostics = [diag]
      action.isPreferred = true
      action.edit = new vscode.WorkspaceEdit()
      action.edit.replace(document.uri, diag.range, match.issue.suggestion)
      actions.push(action)
    }

    return actions
  }
}

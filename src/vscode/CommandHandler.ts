import * as vscode from 'vscode'
import { ConfigManager } from '../config/ConfigManager'
import { GrammarChecker } from '../checker/GrammarChecker'
import { createProvider } from '../providers/ProviderFactory'
import { DiagnosticsManager } from './DiagnosticsManager'
import { StatusBarController } from './StatusBarController'
import { COMMANDS } from '../constants'

// ─── Diff view ────────────────────────────────────────────────────────────────

/**
 * Show a VS Code diff editor comparing the original document with the AI's
 * corrected version.  Uses a virtual document via TextDocumentContentProvider.
 */
function buildCorrectedUri(original: vscode.Uri): vscode.Uri {
  return original.with({ scheme: 'markdown-wise-corrected' })
}

export function registerContentProvider(
  correctedTexts: Map<string, string>,
): vscode.Disposable {
  const provider: vscode.TextDocumentContentProvider = {
    provideTextDocumentContent(uri) {
      return correctedTexts.get(uri.toString()) ?? ''
    },
  }
  return vscode.workspace.registerTextDocumentContentProvider(
    'markdown-wise-corrected',
    provider,
  )
}

// ─── Core check runner ────────────────────────────────────────────────────────

async function runCheck(
  document: vscode.TextDocument,
  selection: vscode.Selection | undefined,
  configManager: ConfigManager,
  diagnosticsManager: DiagnosticsManager,
  statusBar: StatusBarController,
  correctedTexts: Map<string, string>,
): Promise<void> {
  statusBar.setState('checking')

  try {
    const config = configManager.getConfig()
    const apiKey = await configManager.getApiKey(config.provider)

    if (!apiKey) {
      void vscode.window.showErrorMessage(
        `Markdown Wise: No API key configured for "${config.provider}". ` +
          `Run "Markdown Wise: Set API Key" from the Command Palette.`,
      )
      statusBar.setState('error', 'No API key')
      return
    }

    const provider = createProvider(config, apiKey)
    const checker = new GrammarChecker(provider, config)

    const result =
      selection && !selection.isEmpty
        ? await checker.checkSelection(document, selection)
        : await checker.checkDocument(document)

    // ── Full-doc (large file) path ──────────────────────────────────────────
    if (result.fullCorrected !== undefined) {
      const correctedUri = buildCorrectedUri(document.uri)
      correctedTexts.set(correctedUri.toString(), result.fullCorrected)

      await vscode.commands.executeCommand(
        'vscode.diff',
        document.uri,
        correctedUri,
        `Markdown Wise — ${vscode.workspace.asRelativePath(document.uri)}`,
      )
      statusBar.setState('idle')
      return
    }

    // ── Per-issue path ──────────────────────────────────────────────────────
    const located = result.located ?? []
    diagnosticsManager.set(document, located)
    statusBar.setState('idle')

    if (located.length === 0) {
      void vscode.window.showInformationMessage('Markdown Wise: No issues found ✓')
    } else {
      const n = located.length
      void vscode.window.showInformationMessage(
        `Markdown Wise: Found ${n} issue${n === 1 ? '' : 's'}.`,
      )
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    statusBar.setState('error', msg)
    void vscode.window.showErrorMessage(`Markdown Wise: ${msg}`)
  }
}

// ─── Command registration ────────────────────────────────────────────────────

export function registerCommands(
  configManager: ConfigManager,
  diagnosticsManager: DiagnosticsManager,
  statusBar: StatusBarController,
  correctedTexts: Map<string, string>,
): vscode.Disposable[] {
  // ── Check Document ──────────────────────────────────────────────────────────
  const checkDocument = vscode.commands.registerCommand(
    COMMANDS.CHECK_DOCUMENT,
    async () => {
      const editor = vscode.window.activeTextEditor
      if (!editor) return

      if (!configManager.isFileIncluded(editor.document)) {
        void vscode.window.showInformationMessage(
          'Markdown Wise: This file is not in the configured include list.',
        )
        return
      }

      await runCheck(
        editor.document,
        undefined,
        configManager,
        diagnosticsManager,
        statusBar,
        correctedTexts,
      )
    },
  )

  // ── Check Selection ─────────────────────────────────────────────────────────
  const checkSelection = vscode.commands.registerCommand(
    COMMANDS.CHECK_SELECTION,
    async () => {
      const editor = vscode.window.activeTextEditor
      if (!editor) return

      if (editor.selection.isEmpty) {
        void vscode.window.showWarningMessage('Markdown Wise: No text selected.')
        return
      }

      await runCheck(
        editor.document,
        editor.selection,
        configManager,
        diagnosticsManager,
        statusBar,
        correctedTexts,
      )
    },
  )

  // ── Fix All ─────────────────────────────────────────────────────────────────
  const fixAll = vscode.commands.registerCommand(COMMANDS.FIX_ALL, async () => {
    const editor = vscode.window.activeTextEditor
    if (!editor) return

    const located = diagnosticsManager.getLocated(editor.document.uri)
    if (located.length === 0) {
      void vscode.window.showInformationMessage('Markdown Wise: No issues to fix.')
      return
    }

    const edit = new vscode.WorkspaceEdit()

    // Sort in reverse order so earlier replacements don't shift later positions
    const sorted = [...located].sort((a, b) =>
      b.diagnostic.range.start.compareTo(a.diagnostic.range.start),
    )
    for (const { diagnostic, issue } of sorted) {
      edit.replace(editor.document.uri, diagnostic.range, issue.suggestion)
    }

    await vscode.workspace.applyEdit(edit)
    diagnosticsManager.clear(editor.document)

    const n = located.length
    void vscode.window.showInformationMessage(
      `Markdown Wise: Applied ${n} fix${n === 1 ? '' : 'es'}.`,
    )
  })

  // ── Set API Key ─────────────────────────────────────────────────────────────
  const setApiKey = vscode.commands.registerCommand(
    COMMANDS.SET_API_KEY,
    async () => {
      const config = configManager.getConfig()
      const key = await vscode.window.showInputBox({
        title: `Markdown Wise: Set API Key for "${config.provider}"`,
        prompt: `Paste your ${config.provider} API key`,
        password: true,
        placeHolder: 'sk-…',
        ignoreFocusOut: true,
      })

      if (key === undefined) return // cancelled

      if (!key.trim()) {
        await configManager.deleteApiKey(config.provider)
        void vscode.window.showInformationMessage(
          `Markdown Wise: API key cleared for "${config.provider}".`,
        )
      } else {
        await configManager.setApiKey(config.provider, key.trim())
        void vscode.window.showInformationMessage(
          `Markdown Wise: API key saved for "${config.provider}".`,
        )
      }
    },
  )

  return [checkDocument, checkSelection, fixAll, setApiKey]
}

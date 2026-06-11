import * as vscode from 'vscode'
import { ConfigManager } from './config/ConfigManager'
import { GrammarChecker } from './checker/GrammarChecker'
import { createProvider } from './providers/ProviderFactory'
import { DiagnosticsManager } from './vscode/DiagnosticsManager'
import { MarkdownWiseCodeActionProvider } from './vscode/CodeActionProvider'
import { StatusBarController } from './vscode/StatusBarController'
import {
  registerCommands,
  registerContentProvider,
} from './vscode/CommandHandler'

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  // ─── Core services ──────────────────────────────────────────────────────────
  const configManager = new ConfigManager(context.secrets)
  const diagnosticsManager = new DiagnosticsManager()
  const statusBar = new StatusBarController()

  // Shared map: corrected URI string → corrected text (for diff view)
  const correctedTexts = new Map<string, string>()

  // ─── VS Code registrations ──────────────────────────────────────────────────

  // Virtual document provider for large-file diff view
  const contentProvider = registerContentProvider(correctedTexts)

  // Code-action provider (quick-fix squiggles) — register for all languages;
  // we only ever populate diagnostics for files that pass the include filter.
  const codeActionProvider = vscode.languages.registerCodeActionsProvider(
    [{ pattern: '**/*' }],
    new MarkdownWiseCodeActionProvider(diagnosticsManager),
    MarkdownWiseCodeActionProvider.metadata,
  )

  // Commands
  const commands = registerCommands(
    configManager,
    diagnosticsManager,
    statusBar,
    correctedTexts,
  )

  // ─── Auto-check on save ─────────────────────────────────────────────────────
  const onSave = vscode.workspace.onDidSaveTextDocument(async (document) => {
    const config = configManager.getConfig()
    if (!config.checkOnSave) return
    if (!configManager.isFileIncluded(document)) return

    statusBar.setState('checking')
    statusBar.show()

    try {
      const apiKey = await configManager.getApiKey(config.provider)
      if (!apiKey) {
        statusBar.setState('error', 'No API key')
        return
      }

      const provider = createProvider(config, apiKey)
      const checker = new GrammarChecker(provider, config)
      const result = await checker.checkDocument(document)

      if (result.fullCorrected !== undefined) {
        // Large file — don't auto-open diff on save; just notify
        statusBar.setState('idle')
        const choice = await vscode.window.showInformationMessage(
          'Markdown Wise: File is large — open grammar diff?',
          'Open Diff',
          'Dismiss',
        )
        if (choice === 'Open Diff') {
          await vscode.commands.executeCommand('markdownWise.checkDocument')
        }
      } else {
        diagnosticsManager.set(document, result.located ?? [])
        statusBar.setState('idle')
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      statusBar.setState('error', msg)
    }
  })

  // ─── Status bar visibility ──────────────────────────────────────────────────
  const onEditorChange = vscode.window.onDidChangeActiveTextEditor((editor) => {
    if (editor && configManager.isFileIncluded(editor.document)) {
      statusBar.show()
    } else {
      statusBar.hide()
    }
  })

  // ─── Cleanup ────────────────────────────────────────────────────────────────
  const onClose = vscode.workspace.onDidCloseTextDocument((document) => {
    diagnosticsManager.clear(document)
  })

  // Initialise status bar for the currently active editor
  const activeEditor = vscode.window.activeTextEditor
  if (activeEditor && configManager.isFileIncluded(activeEditor.document)) {
    statusBar.show()
  }

  context.subscriptions.push(
    diagnosticsManager,
    statusBar,
    contentProvider,
    codeActionProvider,
    onSave,
    onEditorChange,
    onClose,
    ...commands,
  )
}

export function deactivate(): void {
  // VS Code disposes all context.subscriptions automatically.
}

import * as vscode from 'vscode'
import { COMMANDS, DISPLAY_NAME } from '../constants'

export type StatusState = 'idle' | 'checking' | 'error'

/**
 * Manages the status bar item shown at the bottom-right when an included file
 * is active.  Clicking it re-runs Check Document.
 */
export class StatusBarController implements vscode.Disposable {
  private readonly item: vscode.StatusBarItem

  constructor() {
    this.item = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Right,
      // Priority: sit to the right of most other items
      100,
    )
    this.item.command = COMMANDS.CHECK_DOCUMENT
    this.setState('idle')
  }

  show(): void {
    this.item.show()
  }

  hide(): void {
    this.item.hide()
  }

  setState(state: StatusState, detail?: string): void {
    switch (state) {
      case 'idle':
        this.item.text = `$(check) ${DISPLAY_NAME}`
        this.item.tooltip = 'Grammar check complete — click to re-check'
        this.item.backgroundColor = undefined
        break

      case 'checking':
        this.item.text = `$(sync~spin) ${DISPLAY_NAME}`
        this.item.tooltip = 'Checking grammar…'
        this.item.backgroundColor = undefined
        break

      case 'error':
        this.item.text = `$(warning) ${DISPLAY_NAME}`
        this.item.tooltip = detail
          ? `Error: ${detail} — click to retry`
          : 'Grammar check failed — click to retry'
        this.item.backgroundColor = new vscode.ThemeColor(
          'statusBarItem.warningBackground',
        )
        break
    }
  }

  dispose(): void {
    this.item.dispose()
  }
}

import * as vscode from 'vscode'
import { LocatedIssue } from '../checker/ResponseParser'
import { EXTENSION_ID } from '../constants'

/**
 * Wraps a DiagnosticCollection and keeps a parallel map from URI → LocatedIssue[]
 * so the CodeActionProvider can look up the associated fix for each diagnostic.
 */
export class DiagnosticsManager implements vscode.Disposable {
  private readonly collection: vscode.DiagnosticCollection
  private readonly store = new Map<string, LocatedIssue[]>()

  constructor() {
    this.collection = vscode.languages.createDiagnosticCollection(EXTENSION_ID)
  }

  /** Replace all diagnostics for a document. */
  set(document: vscode.TextDocument, items: LocatedIssue[]): void {
    const key = document.uri.toString()
    this.store.set(key, items)
    this.collection.set(
      document.uri,
      items.map((i) => i.diagnostic),
    )
  }

  /** Remove all diagnostics for a single document. */
  clear(document: vscode.TextDocument): void {
    const key = document.uri.toString()
    this.store.delete(key)
    this.collection.delete(document.uri)
  }

  /** Remove diagnostics for all documents. */
  clearAll(): void {
    this.store.clear()
    this.collection.clear()
  }

  /** Return the LocatedIssue list for a given URI (used by CodeActionProvider). */
  getLocated(uri: vscode.Uri): LocatedIssue[] {
    return this.store.get(uri.toString()) ?? []
  }

  dispose(): void {
    this.collection.dispose()
  }
}

/**
 * Abstract base class for all AI providers.
 * Subclasses implement `check()` which sends a system prompt + user text to
 * the underlying model and returns the raw string response.
 */
export abstract class BaseProvider {
  abstract readonly name: string

  /**
   * Send a grammar-check request to the AI.
   * @param systemPrompt  The instruction prompt (already resolved, no template vars).
   * @param userText      The document text (or selection) to check.
   * @returns             The raw string response from the model.
   */
  abstract check(systemPrompt: string, userText: string): Promise<string>

  /**
   * Strip markdown code fences that some models wrap around JSON responses.
   */
  protected stripCodeFence(raw: string): string {
    return raw
      .replace(/^```(?:json)?\s*/im, '')
      .replace(/\s*```\s*$/im, '')
      .trim()
  }
}

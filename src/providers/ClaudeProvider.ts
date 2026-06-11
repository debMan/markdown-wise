import { BaseProvider } from './BaseProvider'

interface ClaudeResponse {
  content?: Array<{ type: string; text: string }>
  error?: { type: string; message: string }
}

export class ClaudeProvider extends BaseProvider {
  readonly name = 'Claude'

  private readonly baseUrl = 'https://api.anthropic.com/v1'

  constructor(
    private readonly apiKey: string,
    private readonly model: string = 'claude-3-haiku-20240307',
  ) {
    super()
  }

  async check(systemPrompt: string, userText: string): Promise<string> {
    const response = await fetch(`${this.baseUrl}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 4096,
        system: systemPrompt,
        messages: [{ role: 'user', content: userText }],
        temperature: 0,
      }),
    })

    if (!response.ok) {
      const body = await response.text()
      throw new Error(`Claude ${response.status}: ${body}`)
    }

    const data = (await response.json()) as ClaudeResponse
    if (data.error) throw new Error(`Claude error: ${data.error.message}`)

    const text =
      data.content?.find((c) => c.type === 'text')?.text ?? ''
    return this.stripCodeFence(text)
  }
}

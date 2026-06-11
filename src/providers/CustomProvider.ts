import { BaseProvider } from './BaseProvider'

interface ChatCompletionResponse {
  choices: Array<{ message: { content: string } }>
  error?: { message: string }
}

/**
 * Talks to any OpenAI-compatible endpoint (Ollama, OpenRouter, LM Studio, …).
 */
export class CustomProvider extends BaseProvider {
  readonly name = 'Custom'

  private readonly chatUrl: string

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    apiUrl: string,
  ) {
    super()
    if (!apiUrl?.trim()) {
      throw new Error(
        'Custom provider: markdownWise.apiUrl must be set (e.g. http://localhost:11434/v1)',
      )
    }
    const base = apiUrl.replace(/\/+$/, '')
    // Accept either a base URL or a full /chat/completions path
    this.chatUrl = base.endsWith('/chat/completions')
      ? base
      : `${base}/chat/completions`
  }

  async check(systemPrompt: string, userText: string): Promise<string> {
    const response = await fetch(this.chatUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userText },
        ],
        temperature: 0,
      }),
    })

    if (!response.ok) {
      const body = await response.text()
      throw new Error(`Custom provider ${response.status}: ${body}`)
    }

    const data = (await response.json()) as ChatCompletionResponse
    if (data.error) throw new Error(`Custom provider error: ${data.error.message}`)

    return this.stripCodeFence(data.choices[0]?.message?.content ?? '')
  }
}

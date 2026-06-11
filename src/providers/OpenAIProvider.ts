import { BaseProvider } from './BaseProvider'

interface ChatCompletionResponse {
  choices: Array<{ message: { content: string } }>
  error?: { message: string }
}

export class OpenAIProvider extends BaseProvider {
  readonly name = 'OpenAI'

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly baseUrl: string = 'https://api.openai.com/v1',
  ) {
    super()
  }

  async check(systemPrompt: string, userText: string): Promise<string> {
    const url = `${this.baseUrl.replace(/\/+$/, '')}/chat/completions`

    const response = await fetch(url, {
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
        // Request JSON output when the model supports it
        response_format: { type: 'json_object' },
      }),
    })

    if (!response.ok) {
      const body = await response.text()
      throw new Error(`OpenAI ${response.status}: ${body}`)
    }

    const data = (await response.json()) as ChatCompletionResponse
    if (data.error) throw new Error(`OpenAI error: ${data.error.message}`)

    return this.stripCodeFence(data.choices[0]?.message?.content ?? '')
  }
}

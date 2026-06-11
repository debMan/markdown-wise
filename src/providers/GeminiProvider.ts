import { BaseProvider } from './BaseProvider'

interface GeminiResponse {
  candidates?: Array<{
    content: { parts: Array<{ text: string }> }
  }>
  error?: { message: string; code: number }
}

export class GeminiProvider extends BaseProvider {
  readonly name = 'Gemini'

  private readonly baseUrl =
    'https://generativelanguage.googleapis.com/v1beta/models'

  constructor(
    private readonly apiKey: string,
    private readonly model: string = 'gemini-1.5-flash',
  ) {
    super()
  }

  async check(systemPrompt: string, userText: string): Promise<string> {
    const url = `${this.baseUrl}/${this.model}:generateContent?key=${this.apiKey}`

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userText }] }],
        generationConfig: {
          temperature: 0,
          // Ask for JSON MIME type so Gemini constrains output format
          responseMimeType: 'application/json',
        },
      }),
    })

    if (!response.ok) {
      const body = await response.text()
      throw new Error(`Gemini ${response.status}: ${body}`)
    }

    const data = (await response.json()) as GeminiResponse
    if (data.error) throw new Error(`Gemini error: ${data.error.message}`)

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
    return this.stripCodeFence(text)
  }
}

import { ExtensionConfig } from '../types'
import { DEFAULT_MODELS } from '../constants'
import { BaseProvider } from './BaseProvider'
import { OpenAIProvider } from './OpenAIProvider'
import { GeminiProvider } from './GeminiProvider'
import { ClaudeProvider } from './ClaudeProvider'
import { CustomProvider } from './CustomProvider'

/**
 * Instantiate the correct provider from the current extension config + API key.
 * Throws if the provider name is unknown or a required field (e.g. apiUrl for
 * custom) is missing.
 */
export function createProvider(config: ExtensionConfig, apiKey: string): BaseProvider {
  const model = config.model.trim() || DEFAULT_MODELS[config.provider] || ''

  switch (config.provider) {
    case 'openai':
      return new OpenAIProvider(apiKey, model)

    case 'gemini':
      return new GeminiProvider(apiKey, model)

    case 'claude':
      return new ClaudeProvider(apiKey, model)

    case 'custom':
      return new CustomProvider(apiKey, model, config.apiUrl)

    default: {
      // TypeScript exhaustiveness guard
      const _: never = config.provider
      throw new Error(`Unknown provider: ${_}`)
    }
  }
}

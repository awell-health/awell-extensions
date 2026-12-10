import { type ChatOpenAIFields } from '@langchain/openai'
import { type OpenAIModelType } from './types'

export const getDefaultConfig = (
  modelType: OpenAIModelType,
): Partial<ChatOpenAIFields> => {
  switch (modelType) {
    case OPENAI_MODELS.GPT61Terra:
      return {
        temperature: 1,
        maxRetries: 3,
        // gpt-6.1-terra only accepts the default temperature (1).
        // 60s per-request ceiling: it is a reasoning model and a single
        // generation can exceed a 30s limit, causing every retry to time out
        // and the action to fail after ~2min. See summarizeForm.
        timeout: 60000,
      }
    default:
      return {
        temperature: 0,
        maxRetries: 3,
        timeout: 60000,
      }
  }
}

/**
 * Simplified model aliases for easier reference in code.
 * Use these constants instead of raw strings when specifying models.
 */
export const OPENAI_MODELS = {
  GPT61Terra: 'gpt-6.1-terra',
} as const

/**
 * Maps model aliases to specific versioned model names.
 * Use versioned snapshots rather than base model names when OpenAI publishes
 * one, to keep behavior consistent as models are updated.
 *
 * gpt-6.1-terra replaces gpt-5-mini (shut down 2026-12-11) and has no dated
 * snapshot yet: pin one here once OpenAI publishes it.
 */
export const MODEL_VERSIONS = {
  [OPENAI_MODELS.GPT61Terra]: 'gpt-6.1-terra',
} as const

import { LangChainTracer } from '@langchain/core/tracers/tracer_langchain'
import { ChatOpenAI } from '@langchain/openai'
import { Client } from 'langsmith'
import { isNil } from 'lodash'
import { MODEL_VERSIONS, OPENAI_MODELS, getDefaultConfig } from './constants'
import { type CreateOpenAIModelConfig, type OpenAIModelConfig } from './types'

/**
 * Creates a configured OpenAI model instance with proper tracing metadata
 * Settings can optionally include openAiApiKey, otherwise falls back to environment configuration
 *
 * @param config - Configuration for model creation
 * @returns Configured model, metadata for tracing, and optional callbacks for hiding data
 * @throws Error if no API key is available in either settings or environment
 *
 * @example
 * ```typescript
 * const { model, metadata, callbacks } = await createOpenAIModel({
 *   settings,
 *   helpers,
 *   payload,
 *   modelType: OPENAI_MODELS.GPT61Terra,
 *   hideDataForTracing: true
 * })
 * ```
 */
export const createOpenAIModel = async ({
  settings = {},
  helpers,
  payload,
  modelType = OPENAI_MODELS.GPT61Terra,
  modelConfigOverrides,
  hideDataForTracing = false,
}: CreateOpenAIModelConfig & {
  hideDataForTracing?: boolean
}): Promise<OpenAIModelConfig> => {
  const apiKey = settings.openAiApiKey ?? helpers.getOpenAIConfig().apiKey

  if (isNil(apiKey)) {
    throw new Error(
      'No OpenAI API key available in settings or environment configuration',
    )
  }

  const config = { ...getDefaultConfig(modelType), ...modelConfigOverrides }
  const reasoningEffort = config.reasoning?.effort

  const model = new ChatOpenAI({
    ...config,
    // @langchain/openai 1.5.1 only sends reasoning_effort for models it
    // recognises as reasoning models (o*, gpt-5*), so for gpt-6.x it would be
    // dropped silently. Send it ourselves until we can upgrade, which needs
    // openai@7 (see docs/standards/dependency-cve-upgrades.md).
    ...(reasoningEffort != null && {
      modelKwargs: { ...config.modelKwargs, reasoning_effort: reasoningEffort },
    }),
    // model and apiKey are enforced last so per-action overrides cannot change them
    model: MODEL_VERSIONS[modelType],
    apiKey,
  })

  let callbacks
  if (hideDataForTracing) {
    // Utility function to mask outputs while preserving token usage
    const maskOutputs = (
      outputs: Record<string, any>,
    ): {
      generations: any[]
      llmOutput?: { tokenUsage: unknown }
    } => {
      const maskedGenerations = outputs.generations.map(
        (generationArray: any[]) =>
          generationArray.map((generation) => ({
            text: '[MASKED]',
            message: {
              lc: 1,
              type: 'constructor',
              id: ['langchain_core', 'messages', 'AIMessage'],
              kwargs: {
                content: '[MASKED]',
                response_metadata: {
                  tokenUsage:
                    generation.message?.kwargs?.response_metadata?.tokenUsage,
                  finish_reason:
                    generation.message?.kwargs?.response_metadata
                      ?.finish_reason,
                },
              },
            },
          })),
      )

      return {
        generations: maskedGenerations,
        llmOutput: {
          tokenUsage: outputs.llmOutput?.tokenUsage,
        },
      }
    }

    const client = new Client({
      hideInputs: () => ({}),
      hideOutputs: maskOutputs,
    })
    callbacks = [new LangChainTracer({ client })]
  }

  return {
    model,
    metadata: {
      activity_id: payload.activity.id ?? '',
      tenant_id: payload.pathway.tenant_id ?? '',
      care_flow_definition_id: payload.pathway.definition_id ?? '',
      care_flow_id: payload.pathway.id ?? '',
      org_slug: payload.pathway.org_slug ?? '',
      org_id: payload.pathway.org_id ?? '',
    },
    callbacks, // if not hideDataForTracing, callbacks is undefined, will use default callbacks
  }
}

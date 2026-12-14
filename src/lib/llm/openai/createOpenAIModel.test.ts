import { createOpenAIModel } from './createOpenAIModel'
import { MODEL_VERSIONS, OPENAI_MODELS } from './constants'

const buildArgs = (
  overrides: Record<string, unknown> = {},
): Parameters<typeof createOpenAIModel>[0] => ({
  settings: {},
  helpers: {
    getOpenAIConfig: () => ({ apiKey: 'env-api-key' }),
  },
  payload: {
    pathway: {
      id: 'pathway-1',
      definition_id: 'def-1',
      tenant_id: 'tenant-1',
      org_slug: 'org-slug',
      org_id: 'org-1',
    },
    activity: { id: 'activity-1' },
  },
  ...overrides,
})

describe('createOpenAIModel', () => {
  it('attaches no tracer: the extension server traces every model call to Phoenix', async () => {
    const { callbacks } = await createOpenAIModel(buildArgs())

    expect(callbacks).toBeUndefined()
  })

  it('applies the model defaults from getDefaultConfig', async () => {
    const { model } = await createOpenAIModel(buildArgs())

    expect(model.model).toBe(MODEL_VERSIONS[OPENAI_MODELS.GPT61Terra])
    // Raised from 30s to 60s to give reasoning-model latency headroom
    expect(model.timeout).toBe(60000)
    // No reasoning override by default -> preserves the model's default quality
    expect(model.reasoning).toBeUndefined()
  })

  it('merges modelConfigOverrides on top of the defaults', async () => {
    const { model } = await createOpenAIModel(
      buildArgs({ modelConfigOverrides: { reasoning: { effort: 'low' } } }),
    )

    expect(model.reasoning).toEqual({ effort: 'low' })
    // Untouched defaults still apply
    expect(model.timeout).toBe(60000)
  })

  it('sends a reasoning effort override to the API', async () => {
    // @langchain/openai 1.5.1 only forwards reasoning_effort for models it
    // recognises as reasoning models (o*, gpt-5*), which excludes gpt-6.x
    const { model } = await createOpenAIModel(
      buildArgs({ modelConfigOverrides: { reasoning: { effort: 'low' } } }),
    )

    expect(model.invocationParams({})).toMatchObject({
      model: 'gpt-6.1-terra',
      reasoning_effort: 'low',
      temperature: 1,
    })
  })

  it('sends no reasoning effort by default', async () => {
    const { model } = await createOpenAIModel(buildArgs())

    expect(model.invocationParams({})).not.toHaveProperty('reasoning_effort')
  })

  it('does not allow overrides to change the enforced model or apiKey', async () => {
    const { model } = await createOpenAIModel(
      buildArgs({
        settings: { openAiApiKey: 'settings-api-key' },
        modelConfigOverrides: {
          model: 'gpt-4o',
          apiKey: 'hijacked-key',
          reasoning: { effort: 'low' },
        },
      }),
    )

    expect(model.model).toBe(MODEL_VERSIONS[OPENAI_MODELS.GPT61Terra])
    expect(model.apiKey).toBe('settings-api-key')
    expect(model.reasoning).toEqual({ effort: 'low' })
  })

  it('throws when no API key is available', async () => {
    await expect(
      createOpenAIModel(
        buildArgs({
          helpers: { getOpenAIConfig: () => ({ apiKey: undefined }) },
        }),
      ),
    ).rejects.toThrow('No OpenAI API key available')
  })
})

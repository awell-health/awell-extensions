import { TestHelpers } from '@awell-health/extensions-core'
import { sendCallWithAgent } from '../actions/sendCallWithAgent/sendCallWithAgent'
import { sendCallWithPathway } from '../actions/sendCallWithPathway/sendCallWithPathway'
import { stubBlandHttp } from '../__mocks__/stubBlandHttp'

const AGENT_ID = '7d0c3d2f-3c1d-4b8e-9a4f-1c2b3d4e5f60'

describe.each([
  { name: 'sendCallWithAgent', action: sendCallWithAgent, fields: { agentId: AGENT_ID } },
  { name: 'sendCallWithPathway', action: sendCallWithPathway, fields: { pathwayId: 'pathway-id' } },
])('$name keeps encrypted_key out of the logs', ({ action, fields }) => {
  const { extensionAction, onComplete, onError, helpers, clearMocks } =
    TestHelpers.fromAction(action as any)
  let http: ReturnType<typeof stubBlandHttp>

  const run = async (settings: Record<string, unknown> = {}): Promise<void> => {
    await extensionAction.onEvent({
      payload: {
        fields: {
          phoneNumber: '+12133734253',
          ...fields,
          otherData: JSON.stringify({ encrypted_key: 'legacy-1', foo: 'bar' }),
        },
        patient: { id: 'patient-id' },
        pathway: { id: 'cf-id', definition_id: 'cf-def-id', tenant_id: '123' },
        activity: { id: 'activity-id' },
        settings: { apiKey: 'secret-api-key', ...settings },
      } as any,
      onComplete,
      onError,
      helpers,
      attempt: 1,
    })
  }

  const logged = (): string =>
    JSON.stringify(
      (helpers.log as jest.Mock).mock.calls.map(([data, message]) => [
        data?.err?.toJSON?.() ?? data,
        message,
      ]),
    )

  beforeEach(() => {
    clearMocks()
    jest.clearAllMocks()
  })

  afterEach(() => {
    http.restore()
  })

  test('sends Other data in the body unchanged and redacts the key in the logs', async () => {
    http = stubBlandHttp({ data: { status: 'success', call_id: 'c-1' } })

    await run()

    expect(onError).not.toHaveBeenCalled()
    const body = JSON.parse(http.requests[0].data)
    expect(body.encrypted_key).toBe('legacy-1')
    expect(body.foo).toBe('bar')
    expect(http.requests[0].headers.encrypted_key).toBeUndefined()
    expect(logged()).not.toContain('legacy-1')
    expect(logged()).toContain('[REDACTED]')
  })

  test('keeps the key and API key out of the error and the logs when Bland rejects the call', async () => {
    http = stubBlandHttp({ failWith: 400, data: { message: 'bad' } })

    await run()

    const errorText = JSON.stringify((onError as jest.Mock).mock.calls[0][0])
    expect(errorText).toContain('failed with status 400')
    for (const secret of ['legacy-1', 'secret-api-key']) {
      expect(errorText).not.toContain(secret)
      expect(logged()).not.toContain(secret)
    }
  })
})

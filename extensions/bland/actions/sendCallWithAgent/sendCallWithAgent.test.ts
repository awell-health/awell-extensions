import { TestHelpers } from '@awell-health/extensions-core'
import { ZodError } from 'zod'
import { sendCallWithAgent as action } from '.'
import { fields, FieldsValidationSchema } from './config'
import { BlandApiClient } from '../../api/client'
import { SendCallInputSchema } from '../../api/schema'

const AGENT_ID = '8f9b6f0e-6c1d-4c3e-9c43-2f1f0d6b7a11'

describe('Bland - Send call with agent', () => {
  describe('Action fields', () => {
    it('requires an Agent ID and has no pathway-only fields', () => {
      expect(fields.agentId.required).toBe(true)
      for (const key of [
        'pathwayId',
        'pathwayVersion',
        'tools',
        'analysis_preset',
      ]) {
        expect(fields).not.toHaveProperty(key)
      }
    })

    it('fails if Agent ID is missing or blank', () => {
      expect(() =>
        FieldsValidationSchema.parse({ phoneNumber: '+12133734253' }),
      ).toThrow(ZodError)
      expect(() =>
        FieldsValidationSchema.parse({
          phoneNumber: '+12133734253',
          agentId: '  ',
        }),
      ).toThrow(ZodError)
    })

    it('trims the Agent version and treats blank as not set', () => {
      expect(
        FieldsValidationSchema.parse({
          phoneNumber: '+12133734253',
          agentId: AGENT_ID,
          agentVersion: ' staging ',
        }).agentVersion,
      ).toBe('staging')
      expect(
        FieldsValidationSchema.parse({
          phoneNumber: '+12133734253',
          agentId: AGENT_ID,
          agentVersion: '',
        }).agentVersion,
      ).toBeUndefined()
    })
  })

  describe('SendCallInputSchema', () => {
    it('accepts agent_id without task or pathway_id', () => {
      expect(() =>
        SendCallInputSchema.parse({
          phone_number: '+1',
          agent_id: AGENT_ID,
          agent_version: 'production',
        }),
      ).not.toThrow()
    })

    it.each([
      [
        { pathway_id: 'pathway-id' },
        '`agent_id` cannot be combined with `pathway_id` or `persona_id`',
      ],
      [
        { persona_id: 'persona-id' },
        '`agent_id` cannot be combined with `pathway_id` or `persona_id`',
      ],
      [
        { task: 'Call the patient' },
        '`task` must be omitted when providing an `agent_id`',
      ],
      [
        { tools: [{ name: 'lookup' }] },
        '`tools` cannot be used with `agent_id`',
      ],
    ])('rejects agent_id combined with %j', (extra, message) => {
      expect(() =>
        SendCallInputSchema.parse({
          phone_number: '+1',
          agent_id: AGENT_ID,
          ...extra,
        }),
      ).toThrow(message)
    })

    it('rejects agent_version without agent_id', () => {
      expect(() =>
        SendCallInputSchema.parse({
          phone_number: '+1',
          pathway_id: 'pathway-id',
          agent_version: 'production',
        }),
      ).toThrow('`agent_version` requires `agent_id`')
    })

    it('still requires task when neither pathway_id nor agent_id is given', () => {
      expect(() => SendCallInputSchema.parse({ phone_number: '+1' })).toThrow(
        '`task` is required when not providing a `pathway_id` or `agent_id`',
      )
    })
  })

  describe('Action execution', () => {
    const { extensionAction, onComplete, onError, helpers, clearMocks } =
      TestHelpers.fromAction(action)
    let sendCallSpy: jest.SpyInstance

    const run = async (extraFields: Record<string, unknown>): Promise<void> => {
      await extensionAction.onEvent({
        payload: {
          fields: { phoneNumber: '+12133734253', ...extraFields },
          patient: { id: 'patient-id' },
          pathway: {
            id: 'cf-id',
            definition_id: 'cf-def-id',
            tenant_id: '123',
          },
          activity: { id: 'activity-id' },
          settings: { apiKey: 'api-key' },
        } as any,
        onComplete,
        onError,
        helpers,
        attempt: 1,
      })
    }

    beforeEach(() => {
      clearMocks()
      jest.clearAllMocks()
      sendCallSpy = jest
        .spyOn(BlandApiClient.prototype, 'sendCall')
        .mockResolvedValue({
          data: {
            status: 'success',
            call_id: '9d404c1b-6a23-4426-953a-a52c392ff8f1',
            message: 'Call successfully queued.',
          },
        } as any)
    })

    it('sends agent_id, agent_version and Awell metadata to Bland', async () => {
      await run({
        agentId: AGENT_ID,
        agentVersion: '1.2.0',
        requestData: JSON.stringify({ name: 'John Doe' }),
        metadata: JSON.stringify({ campaign_id: '1234' }),
      })

      expect(onError).not.toHaveBeenCalled()
      const body = sendCallSpy.mock.calls[0][0]
      expect(body).toEqual(
        expect.objectContaining({
          phone_number: '+12133734253',
          agent_id: AGENT_ID,
          agent_version: '1.2.0',
          request_data: { name: 'John Doe' },
          metadata: {
            campaign_id: '1234',
            awell_patient_id: 'patient-id',
            awell_care_flow_definition_id: 'cf-def-id',
            awell_care_flow_id: 'cf-id',
            awell_activity_id: 'activity-id',
          },
        }),
      )
      expect(body.pathway_id).toBeUndefined()
      expect(body.task).toBeUndefined()
      expect(onComplete).toHaveBeenCalledWith(
        expect.objectContaining({
          data_points: { call_id: '9d404c1b-6a23-4426-953a-a52c392ff8f1' },
        }),
      )
    })

    it('leaves completion to the webhook when completing async', async () => {
      await run({
        agentId: AGENT_ID,
        webhook: 'https://webhook.site/1234',
        completeExtensionActivityAsync: true,
      })

      expect(sendCallSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          webhook: 'https://webhook.site/1234?activity_id=activity-id',
        }),
      )
      expect(onComplete).not.toHaveBeenCalled()
    })

    it('errors without calling Bland when otherData adds a pathway_id', async () => {
      await run({
        agentId: AGENT_ID,
        otherData: JSON.stringify({ pathway_id: 'pathway-id' }),
      })

      expect(sendCallSpy).not.toHaveBeenCalled()
      expect(onError).toHaveBeenCalled()
    })
  })
})

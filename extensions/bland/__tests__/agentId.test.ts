import { TestHelpers } from '@awell-health/extensions-core'
import { sendCallWithPathway as action } from '../actions/sendCallWithPathway'
import { FieldsValidationSchema } from '../actions/sendCallWithPathway/config/fields'
import { BlandApiClient } from '../api/client'
import { SendCallInputSchema } from '../api/schema'

const AGENT_ID = '8f9b6f0e-6c1d-4c3e-9c43-2f1f0d6b7a11'

describe('Bland - agent_id support', () => {
  describe('sendCallWithPathway fields', () => {
    it('accepts an Agent ID without a Pathway ID', () => {
      const parsed = FieldsValidationSchema.parse({
        phoneNumber: '+12133734253',
        agentId: AGENT_ID,
      })
      expect(parsed.agentId).toBe(AGENT_ID)
      expect(parsed.pathwayId).toBeUndefined()
    })

    it('accepts a Pathway ID without an Agent ID', () => {
      const parsed = FieldsValidationSchema.parse({
        phoneNumber: '+12133734253',
        pathwayId: 'pathway-id',
        agentId: '',
      })
      expect(parsed.pathwayId).toBe('pathway-id')
      expect(parsed.agentId).toBeUndefined()
    })

    it('rejects both a Pathway ID and an Agent ID', () => {
      expect(() =>
        FieldsValidationSchema.parse({
          phoneNumber: '+12133734253',
          pathwayId: 'pathway-id',
          agentId: AGENT_ID,
        }),
      ).toThrow('Provide exactly one of Pathway ID or Agent ID')
    })

    it('rejects neither a Pathway ID nor an Agent ID, including blank values', () => {
      expect(() =>
        FieldsValidationSchema.parse({
          phoneNumber: '+12133734253',
          pathwayId: '  ',
          agentId: '',
        }),
      ).toThrow('Provide exactly one of Pathway ID or Agent ID')
    })

    it('rejects a Pathway version with an Agent ID', () => {
      expect(() =>
        FieldsValidationSchema.parse({
          phoneNumber: '+12133734253',
          agentId: AGENT_ID,
          pathwayVersion: 2,
        }),
      ).toThrow('Pathway version can only be used with a Pathway ID')
    })
  })

  describe('sendCallWithPathway fields: agent version and tools', () => {
    it('accepts an Agent version with an Agent ID', () => {
      const parsed = FieldsValidationSchema.parse({
        phoneNumber: '+12133734253',
        agentId: AGENT_ID,
        agentVersion: ' staging ',
      })
      expect(parsed.agentVersion).toBe('staging')
    })

    it('treats a blank Agent version as not set', () => {
      const parsed = FieldsValidationSchema.parse({
        phoneNumber: '+12133734253',
        pathwayId: 'pathway-id',
        agentVersion: '',
      })
      expect(parsed.agentVersion).toBeUndefined()
    })

    it('rejects an Agent version without an Agent ID', () => {
      expect(() =>
        FieldsValidationSchema.parse({
          phoneNumber: '+12133734253',
          pathwayId: 'pathway-id',
          agentVersion: 'production',
        }),
      ).toThrow('Agent version can only be used with an Agent ID')
    })

    it('rejects Tools with an Agent ID', () => {
      expect(() =>
        FieldsValidationSchema.parse({
          phoneNumber: '+12133734253',
          agentId: AGENT_ID,
          tools: JSON.stringify([{ name: 'lookup' }]),
        }),
      ).toThrow('Tools cannot be used with an Agent ID')
    })

    it('allows cleared Tools with an Agent ID', () => {
      expect(() =>
        FieldsValidationSchema.parse({
          phoneNumber: '+12133734253',
          agentId: AGENT_ID,
          tools: '[]',
        }),
      ).not.toThrow()
    })
  })

  describe('SendCallInputSchema', () => {
    it('rejects agent_version without agent_id', () => {
      expect(() =>
        SendCallInputSchema.parse({
          phone_number: '+1',
          pathway_id: 'pathway-id',
          agent_version: 'production',
        }),
      ).toThrow('`agent_version` requires `agent_id`')
    })

    it('rejects tools with agent_id', () => {
      expect(() =>
        SendCallInputSchema.parse({
          phone_number: '+1',
          agent_id: AGENT_ID,
          tools: [{ name: 'lookup' }],
        }),
      ).toThrow('`tools` cannot be used with `agent_id`')
    })

    it('accepts agent_id without task or pathway_id', () => {
      expect(() =>
        SendCallInputSchema.parse({ phone_number: '+1', agent_id: AGENT_ID }),
      ).not.toThrow()
    })

    it('rejects agent_id combined with pathway_id', () => {
      expect(() =>
        SendCallInputSchema.parse({
          phone_number: '+1',
          agent_id: AGENT_ID,
          pathway_id: 'pathway-id',
        }),
      ).toThrow(
        '`agent_id` cannot be combined with `pathway_id` or `persona_id`',
      )
    })

    it('rejects agent_id combined with persona_id', () => {
      expect(() =>
        SendCallInputSchema.parse({
          phone_number: '+1',
          agent_id: AGENT_ID,
          persona_id: 'persona-id',
        }),
      ).toThrow(
        '`agent_id` cannot be combined with `pathway_id` or `persona_id`',
      )
    })

    it('rejects agent_id combined with task', () => {
      expect(() =>
        SendCallInputSchema.parse({
          phone_number: '+1',
          agent_id: AGENT_ID,
          task: 'Call the patient',
        }),
      ).toThrow('`task` must be omitted when providing an `agent_id`')
    })

    it('still requires task when neither pathway_id nor agent_id is given', () => {
      expect(() => SendCallInputSchema.parse({ phone_number: '+1' })).toThrow(
        '`task` is required when not providing a `pathway_id` or `agent_id`',
      )
    })
  })

  describe('sendCallWithPathway execution', () => {
    const { extensionAction, onComplete, onError, helpers, clearMocks } =
      TestHelpers.fromAction(action)
    let sendCallSpy: jest.SpyInstance

    const payloadWith = (fields: Record<string, unknown>): any => ({
      fields: { phoneNumber: '+12133734253', ...fields },
      patient: { id: 'patient-id' },
      pathway: { id: 'cf-id', definition_id: 'cf-def-id', tenant_id: '123' },
      activity: { id: 'activity-id' },
      settings: { apiKey: 'api-key' },
    })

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

    it('sends agent_id and no pathway_id to Bland', async () => {
      await extensionAction.onEvent({
        payload: payloadWith({ agentId: AGENT_ID, agentVersion: '1.2.0' }),
        onComplete,
        onError,
        helpers,
        attempt: 1,
      })

      expect(onError).not.toHaveBeenCalled()
      const body = sendCallSpy.mock.calls[0][0]
      expect(body.agent_id).toBe(AGENT_ID)
      expect(body.agent_version).toBe('1.2.0')
      expect(body.pathway_id).toBeUndefined()
      expect(body.task).toBeUndefined()
      expect(onComplete).toHaveBeenCalledWith(
        expect.objectContaining({
          data_points: { call_id: '9d404c1b-6a23-4426-953a-a52c392ff8f1' },
        }),
      )
    })

    it('still sends pathway_id and no agent_id to Bland', async () => {
      await extensionAction.onEvent({
        payload: payloadWith({ pathwayId: 'pathway-id' }),
        onComplete,
        onError,
        helpers,
        attempt: 1,
      })

      expect(onError).not.toHaveBeenCalled()
      const body = sendCallSpy.mock.calls[0][0]
      expect(body.pathway_id).toBe('pathway-id')
      expect(body.agent_id).toBeUndefined()
    })

    it('errors without calling Bland when both IDs are set', async () => {
      await extensionAction.onEvent({
        payload: payloadWith({ pathwayId: 'pathway-id', agentId: AGENT_ID }),
        onComplete,
        onError,
        helpers,
        attempt: 1,
      })

      expect(sendCallSpy).not.toHaveBeenCalled()
      expect(onError).toHaveBeenCalled()
    })
  })
})

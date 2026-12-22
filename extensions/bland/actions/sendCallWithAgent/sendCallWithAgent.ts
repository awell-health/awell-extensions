import { type Action } from '@awell-health/extensions-core'
import { Category } from '@awell-health/extensions-core'
import { validatePayloadAndCreateSdk } from '../../lib/validatePayloadAndCreateSdk'
import { type settings } from '../../settings'
import { fields, FieldsValidationSchema, dataPoints } from './config'
import { SendCallInputSchema } from '../../api/schema'
import { addActivityEventLog } from '../../../../src/lib/awell/addEventLog'
import {
  redactEncryptedKey,
  redactEncryptedKeyField,
} from '../../lib/encryptedKey'

export const sendCallWithAgent: Action<
  typeof fields,
  typeof settings,
  keyof typeof dataPoints
> = {
  key: 'sendCallWithAgent',
  category: Category.COMMUNICATION,
  title: 'Send call with agent',
  description: 'Send an AI phone call run by a Bland Agent',
  fields,
  previewable: true,
  dataPoints,
  supports_automated_retries: true,
  onEvent: async ({ payload, onComplete, onError, helpers }): Promise<void> => {
    helpers.log(
      { fields: redactEncryptedKey(payload.fields) },
      'Processing sendCallWithAgent',
    )

    try {
      const { fields: allFields, blandSdk } = await validatePayloadAndCreateSdk(
        {
          fieldsSchema: FieldsValidationSchema,
          payload,
        },
      )

      const getWebhookUrl = (): string | undefined => {
        if (
          allFields.completeExtensionActivityAsync &&
          allFields.webhook !== undefined
        ) {
          return `${allFields.webhook}?activity_id=${payload.activity.id}`
        }
        return undefined
      }

      const { otherData, ...fields } = allFields

      const sendCallInput = SendCallInputSchema.parse({
        ...fields,
        webhook: getWebhookUrl(),
        ...otherData, // there was a 'webhook' field in this otherData object
        phone_number: fields.phoneNumber,
        agent_id: fields.agentId,
        agent_version: fields.agentVersion,
        request_data: fields.requestData,
        metadata: {
          ...fields.metadata,
          awell_patient_id: payload.patient.id,
          awell_care_flow_definition_id: payload.pathway.definition_id,
          awell_care_flow_id: payload.pathway.id,
          awell_activity_id: payload.activity.id,
        },
        analysis_schema: fields.analysisSchema,
      })

      // TODO: remove this once we validate helpers.log in production
      try {
        helpers.log(
          { sendCallInput: redactEncryptedKeyField(sendCallInput) },
          'Sending call to Bland',
        )
      } catch (err) {
        console.error('unable to use new helpers.log')
        console.error(JSON.stringify(err))
      }
      const { data } = await blandSdk.sendCall(sendCallInput)

      /**
       * If a webhook is provided, we don't need to complete the action
       * as the webhook will handle the completion
       */
      if (allFields.completeExtensionActivityAsync) {
        return
      }

      await onComplete({
        data_points: {
          call_id: data.call_id,
        },
        events: [
          addActivityEventLog({
            message: `Request for call with agent sent to Bland.\nStatus: ${data.status}\nCall ID: ${data.call_id}\nMessage: ${data.message}`,
          }),
        ],
      })
    } catch (err) {
      helpers.log({ err }, 'error', err as Error)
      const error = err as Error
      await onError({
        events: [
          {
            date: new Date().toISOString(),
            text: { en: error.message },
            error: {
              category: 'SERVER_ERROR',
              message: error.message,
            },
          },
        ],
      })
    }
  },
}

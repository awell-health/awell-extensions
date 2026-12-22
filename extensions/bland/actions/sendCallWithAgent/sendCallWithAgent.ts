import { type Action } from '@awell-health/extensions-core'
import { omit } from 'lodash'
import { Category } from '@awell-health/extensions-core'
import { validatePayloadAndCreateSdk } from '../../lib/validatePayloadAndCreateSdk'
import { type settings } from '../../settings'
import { fields, FieldsValidationSchema, dataPoints } from './config'
import { SendCallInputSchema } from '../../api/schema'
import { addActivityEventLog } from '../../../../src/lib/awell/addEventLog'
import { resolveCallDefaults, scheduleCall } from '../../lib/callSchedule'
import {
  redactEncryptedKey,
  redactEncryptedKeyField,
} from '../../lib/encryptedKey'
import { nonEmptyString } from '../../lib/nonEmptyString'

export const sendCallWithAgent: Action<
  typeof fields,
  typeof settings,
  keyof typeof dataPoints
> = {
  key: 'sendCallWithAgent',
  category: Category.COMMUNICATION,
  title: 'Send call with agent',
  description:
    'Send an AI phone call run by a Bland Agent, scheduled for a set local time on the next available day',
  fields,
  previewable: true,
  dataPoints,
  // No automated retries: Bland has no idempotency key, so retrying after
  // Bland accepted the call would place a second call to the patient.
  onEvent: async ({ payload, onComplete, onError, helpers }): Promise<void> => {
    helpers.log(
      { fields: redactEncryptedKey(payload.fields) },
      'Processing sendCallWithAgent',
    )

    try {
      const {
        fields: allFields,
        blandSdk,
        settings,
      } = await validatePayloadAndCreateSdk(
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

      const {
        otherData,
        callTime,
        bufferMinutes,
        skipHolidaysAndWeekends,
        timezone: fieldTimezone,
        dispatch_hours: fieldDispatchHours,
        ...fields
      } = allFields

      // As in sendCallWithPathway: the encrypted_key header is sent only when
      // the Twilio encryption key setting is set, and an encrypted_key in
      // Other data still goes in the body.
      const encryptedKey = nonEmptyString(settings.twilioEncryptionKey)
      const { timeZone, timeZoneIsDefault, dispatchHours } =
        resolveCallDefaults({
          fieldTimezone,
          fieldDispatchHours,
          otherData,
          settings,
        })
      if (timeZoneIsDefault) {
        helpers.log(
          { timeZone },
          `Warning: no timezone set in the Timezone field, Other data or the Default timezone setting. Bland chooses the call's timezone; the call time is read in ${timeZone}`,
        )
      }
      const { startTime, blandStartTime } = scheduleCall(new Date(), {
        callTime,
        bufferMinutes,
        timeZone,
        skipHolidaysAndWeekends,
      })

      const sendCallInput = SendCallInputSchema.parse({
        ...fields,
        webhook: getWebhookUrl(),
        // there was a 'webhook' field in this otherData object. Its timezone
        // and dispatch_hours are resolved above and set below when not blank.
        ...omit(otherData, ['timezone', 'dispatch_hours']),
        start_time: blandStartTime,
        // Unset, Bland chooses the timezone (from the phone number for US calls).
        ...(!timeZoneIsDefault && { timezone: timeZone }),
        ...(dispatchHours !== undefined && { dispatch_hours: dispatchHours }),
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
      const { data } = await blandSdk.sendCall(sendCallInput, { encryptedKey })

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
          scheduled_time: startTime.toISOString(),
        },
        events: [
          addActivityEventLog({
            message: `Request for call with agent sent to Bland.\nScheduled for: ${blandStartTime} (${timeZone})\nStatus: ${data.status}\nCall ID: ${data.call_id}\nMessage: ${data.message}`,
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

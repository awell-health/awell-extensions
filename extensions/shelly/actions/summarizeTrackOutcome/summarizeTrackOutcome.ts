import { Category, type Action } from '@awell-health/extensions-core'
import { type Activity, type AwellSdk } from '@awell-health/awell-sdk'
import { fields, dataPoints, FieldsValidationSchema } from './config'
import { markdownToHtml } from '../../../../src/utils'
import { summarizeTrackOutcomeWithLLM } from './lib/summarizeTrackOutcomeWithLLM'
import { createOpenAIModel } from '../../../../src/lib/llm/openai'
import { OPENAI_MODELS } from '../../../../src/lib/llm/openai/constants'
import { getTrackData } from '../../lib/getTrackData/index'
import { getCareFlowDetails } from '../../lib/getCareFlowDetails'
import { isNil, sortBy } from 'lodash'
import { addActivityEventLog } from '../../../../src/lib/awell/addEventLog'
import { resolveTrackIds } from '../../../../src/lib/awell'
import { SettingsValidationSchema, type settings } from '../../settings'
import {
  formatSummaryWithDisclaimer,
  resolveDisclaimerConfig,
} from '../../lib/disclaimer'

export const summarizeTrackOutcome: Action<
  typeof fields,
  typeof settings,
  keyof typeof dataPoints
> = {
  key: 'summarizeTrackOutcome',
  category: Category.WORKFLOW,
  title: 'Summarize Track Outcome',
  description:
    'Summarize the care flow track outcome and activities that led to the outcome',
  fields,
  previewable: false,
  dataPoints,

  onEvent: async ({ payload, onComplete, onError, helpers }): Promise<void> => {
    helpers.log({ fields: payload.fields }, 'Processing summarizeTrackOutcome')

    try {
      // 1. Validate input fields
      const {
        instructions,
        trackId: trackIdsField,
        disclaimerText,
        disclaimerPlacement,
      } = FieldsValidationSchema.parse(payload.fields)
      const {
        disclaimerText: tenantDisclaimerText,
        disclaimerPlacement: tenantDisclaimerPlacement,
      } = SettingsValidationSchema.parse(payload.settings ?? {})
      const pathway = payload.pathway

      // 2. Initialize OpenAI model with metadata
      const { model, metadata, callbacks } = await createOpenAIModel({
        settings: {}, // we use built-in API key for OpenAI
        helpers,
        payload,
        modelType: OPENAI_MODELS.GPT61Terra,
        hideDataForTracing: false, // IMPORTANT: set to true if there is a use case that might include PHI
      })

      const awellSdk = await helpers.awellSdk()

      // The Track ID field holds Studio definition IDs; all listed tracks that
      // were activated are summarized together. Without it, use the current
      // activity's track.
      const trackIds = isNil(trackIdsField)
        ? [
            await getCurrentTrackId({
              awellSdk,
              activityId: payload.activity.id,
            }),
          ]
        : await resolveTrackIds({
            awellSdk,
            pathwayId: pathway.id,
            trackIds: trackIdsField,
          })

      // 3. Get track data including forms and decision path, steps in chronological order
      const trackDataPerTrack = await Promise.all(
        trackIds.map(
          async (trackId) =>
            await getTrackData({
              awellSdk,
              pathwayId: pathway.id,
              trackId,
              currentActivityId: (payload.activity as Activity).id,
            }),
        ),
      )
      const trackData = {
        steps: sortBy(
          trackDataPerTrack.flatMap((t) => t.steps),
          'start_date',
        ),
      }

      // 4. Generate summary with LLM
      const summary = await summarizeTrackOutcomeWithLLM({
        model,
        trackActivities: JSON.stringify(trackData, null, 2),
        instructions,
        metadata,
        callbacks,
      })

      // Get care flow details for the disclaimer
      const careFlowDetails = await getCareFlowDetails(awellSdk, pathway.id)

      // Create version string if version is available
      let disclaimerMsg = ''
      if (!isNil(careFlowDetails.version)) {
        disclaimerMsg = `**Important Notice:** The content provided is an AI-generated summary of version ${careFlowDetails.version} of Care Flow "${careFlowDetails.title}" (ID: ${pathway.id}).`
      } else {
        disclaimerMsg = `**Important Notice:** The content provided is an AI-generated summary of Care Flow "${careFlowDetails.title}" (ID: ${pathway.id}).`
      }

      const { disclaimer, placement } = resolveDisclaimerConfig({
        actionDisclaimerText: disclaimerText,
        actionDisclaimerPlacement: disclaimerPlacement,
        tenantDisclaimerText,
        tenantDisclaimerPlacement,
        defaultDisclaimer: disclaimerMsg,
      })

      const htmlSummary = await markdownToHtml(
        formatSummaryWithDisclaimer({
          summary,
          disclaimer,
          placement,
        }),
      )

      await onComplete({
        data_points: {
          outcomeSummary: htmlSummary,
        },
        events: [
          addActivityEventLog({
            message: `Processing track data with ${trackData.steps.length} steps and ${trackData.steps.flatMap((step) => step.activities).length} total activities (hard limit is 500)`,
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

const getCurrentTrackId = async ({
  awellSdk,
  activityId,
}: {
  awellSdk: AwellSdk
  activityId: string
}): Promise<string> => {
  const activityDetails = await awellSdk.orchestration.query({
    activity: {
      __args: {
        id: activityId,
      },
      success: true,
      activity: {
        id: true,
        context: {
          track_id: true,
        },
      },
    },
  })

  const currentActivity = activityDetails?.activity?.activity

  if (isNil(currentActivity) || !activityDetails.activity.success) {
    throw new Error(`Failed to fetch activity ${activityId}`)
  }

  const trackId = currentActivity.context?.track_id

  if (isNil(trackId) || trackId.trim() === '') {
    throw new Error('Could not find track ID for the current activity')
  }

  return trackId
}

import { Category, type Action } from '@awell-health/extensions-core'
import { fields, dataPoints, FieldsValidationSchema } from './config'
import { getResponsesForAllForms } from '../../lib/getFormResponseText'
import { summarizeFormWithLLM } from '../../lib/summarizeFormWithLLM'
import { detectLanguageWithLLM } from '../../lib/detectLanguageWithLLM'
import { DISCLAIMER_MSG_FORM } from '../../lib/constants'
import { SettingsValidationSchema, type settings } from '../../settings'
import { resolveDisclaimerConfig } from '../../lib/disclaimer'
import { getAllFormsInCurrentStep } from '../../../../src/lib/awell'
import { markdownToHtml } from '../../../../src/utils'
import { createOpenAIModel } from '../../../../src/lib/llm/openai'
import { OPENAI_MODELS } from '../../../../src/lib/llm/openai/constants'

export const summarizeFormsInStep: Action<
  typeof fields,
  typeof settings,
  keyof typeof dataPoints
> = {
  key: 'summarizeFormsInStep',
  category: Category.WORKFLOW,
  title: 'Summarize Forms in Step',
  description: 'Summarize the responses of all forms in the step with AI.',
  fields,
  previewable: false,
  dataPoints,
  onEvent: async ({ payload, onComplete, onError, helpers }): Promise<void> => {
    helpers.log({ fields: payload.fields }, 'Processing summarizeFormsInStep')

    try {
      // 1. Validate input fields
      const { summaryFormat, language, disclaimerText, disclaimerPlacement } =
        FieldsValidationSchema.parse(payload.fields)
      const {
        disclaimerText: tenantDisclaimerText,
        disclaimerPlacement: tenantDisclaimerPlacement,
      } = SettingsValidationSchema.parse(payload.settings ?? {})
      const pathway = payload.pathway

      // 2. Initialize OpenAI model with hideDataForTracing enabled
      const { model, metadata, callbacks } = await createOpenAIModel({
        settings: {}, // we use built-in API key for OpenAI
        helpers,
        payload,
        modelType: OPENAI_MODELS.GPT61Terra,
        hideDataForTracing: true, // Hide input and output data when tracing
      })

      // Fetch all forms in the current step
      const formsData = await getAllFormsInCurrentStep({
        awellSdk: await helpers.awellSdk(),
        pathwayId: pathway.id,
        activityId: payload.activity.id,
      })

      // Get responses for all forms
      const { result: allFormsResponseText } = getResponsesForAllForms({
        formsData,
      })

      // Determine which language to use for summarization
      let summaryLanguage = language

      // If language is set to 'Default', detect the language
      if (language === 'Default') {
        try {
          summaryLanguage = await detectLanguageWithLLM({
            model,
            text: allFormsResponseText,
            metadata,
            callbacks,
          })
        } catch (error) {
          // If language detection fails, fall back to 'Default'
          summaryLanguage = 'Default'
        }
      }

      const { disclaimer, placement } = resolveDisclaimerConfig({
        actionDisclaimerText: disclaimerText,
        actionDisclaimerPlacement: disclaimerPlacement,
        tenantDisclaimerText,
        tenantDisclaimerPlacement,
        defaultDisclaimer: DISCLAIMER_MSG_FORM,
      })

      // Summarize all forms' responses
      const summary = await summarizeFormWithLLM({
        model,
        formData: allFormsResponseText,
        summaryFormat,
        language: summaryLanguage,
        disclaimerMessage: disclaimer,
        disclaimerPlacement: placement,
        metadata,
        callbacks, // Add callbacks here
      })

      // Disclaimer is now handled within summarizeFormWithLLM
      const htmlSummary = await markdownToHtml(summary)

      await onComplete({
        data_points: {
          summary: htmlSummary,
        },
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

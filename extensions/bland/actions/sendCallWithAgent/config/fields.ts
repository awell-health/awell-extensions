import { FieldType, type Field } from '@awell-health/extensions-core'
import { omit } from 'lodash'
import z from 'zod'
import {
  fields as pathwayFields,
  FieldsValidationSchema as PathwayFieldsValidationSchema,
} from '../../sendCallWithPathway/config/fields'

/**
 * Fields that don't apply to agent calls: the agent's graph replaces the
 * pathway, Bland rejects call-level `tools`, and drops `analysis_preset`.
 */
const PATHWAY_ONLY_FIELDS = [
  'pathwayId',
  'pathwayVersion',
  'tools',
  'analysis_preset',
] as const

const { phoneNumber, ...sharedFields } = omit(
  pathwayFields,
  PATHWAY_ONLY_FIELDS,
)

export const fields = {
  phoneNumber,
  agentId: {
    id: 'agentId',
    label: 'Agent ID',
    description:
      "The UUID of a Bland Agent in your organization. Runs the agent's saved graph. Requires an organization API key.",
    type: FieldType.TEXT,
    required: true,
  },
  agentVersion: {
    id: 'agentVersion',
    label: 'Agent version',
    description:
      'The agent version and environment to run: "production", "staging", "latest", a published version such as "1.2.0", or "branch:<name>". Defaults to the production pin, which can be routed to an active experiment.',
    type: FieldType.STRING,
    required: false,
  },
  ...sharedFields,
} satisfies Record<string, Field>

export const FieldsValidationSchema = PathwayFieldsValidationSchema.omit({
  pathwayId: true,
  pathwayVersion: true,
  tools: true,
  analysis_preset: true,
}).extend({
  agentId: z.string().trim().min(1),
  agentVersion: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val === '' ? undefined : val)),
})

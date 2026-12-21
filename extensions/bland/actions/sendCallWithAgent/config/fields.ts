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
  callTime: {
    id: 'callTime',
    label: 'Call time',
    description:
      'Local time of day to place the call, 24-hour HH:MM (e.g. "11:00"), in the call\'s timezone: the Timezone field, else the "Default timezone" setting, else America/Los_Angeles. If the action runs later than the call time minus the buffer, the call is scheduled for the next day, skipping weekends and US federal holidays (and Christmas Eve) unless "Skip US federal holidays and weekends" is off.',
    type: FieldType.STRING,
    required: true,
  },
  bufferMinutes: {
    id: 'bufferMinutes',
    label: 'Buffer (minutes)',
    description:
      'Minimum lead time before the call time for a same-day call, 5 to 1440 minutes. Defaults to 10. Example: call time 11:00 with a 60-minute buffer schedules today only if the action runs before 10:00.',
    type: FieldType.NUMERIC,
    required: false,
  },
  skipHolidaysAndWeekends: {
    id: 'skipHolidaysAndWeekends',
    label: 'Skip US federal holidays and weekends',
    description:
      'When on (the default), the call is never scheduled on a Saturday, Sunday, observed US federal holiday or Christmas Eve; it moves to the next workday. Turn off to call on any day.',
    type: FieldType.BOOLEAN,
    required: false,
  },
  ...sharedFields,
  // Same key, so it keeps its place in the shared field order.
  timezone: {
    ...sharedFields.timezone,
    description:
      'IANA timezone for the call, e.g. "America/Chicago". Sets the clock the Call time is read on and is sent to Bland. When empty: a "timezone" in Other data, else the "Default timezone" extension setting, else no timezone is sent, so Bland chooses it (from the phone number for US calls), and the Call time is read in America/Los_Angeles, with a warning in the logs.',
  },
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
  callTime: z
    .string()
    .trim()
    .regex(
      /^([01]?\d|2[0-3]):[0-5]\d$/,
      'Call time must use 24-hour HH:MM format',
    ),
  bufferMinutes: z.number().int().min(5).max(1440).optional().default(10),
  skipHolidaysAndWeekends: z.boolean().optional().default(true),
})

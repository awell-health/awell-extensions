import { type Setting } from '@awell-health/extensions-core'
import { z, type ZodType } from 'zod'

export const settings = {
  apiKey: {
    key: 'apiKey',
    label: 'Bland API key',
    obfuscated: true,
    description: '',
    required: true,
  },
  signingSecret: {
    key: 'signingSecret',
    label: 'Webhook signing secret',
    obfuscated: true,
    description:
      'The webhook signing secret from the Bland dev portal (Account Settings, Keys tab, "Replace Secret"). Bland signs each webhook with an HMAC-SHA256 of the body using it, sent in the `X-Webhook-Signature` header. When set, webhooks that are not signed with it are rejected. When left empty, incoming webhooks are not verified.',
    required: false,
  },
  defaultTimezone: {
    key: 'defaultTimezone',
    label: 'Default timezone',
    obfuscated: false,
    description:
      'IANA timezone name, e.g. "America/Chicago". Used by "Send call with agent" when its own Timezone field is empty, both for scheduling the call time and as the timezone sent to Bland. Defaults to "America/Los_Angeles", Bland\'s default.',
    required: false,
  },
  defaultDispatchHours: {
    key: 'defaultDispatchHours',
    label: 'Default dispatch hours',
    obfuscated: false,
    description:
      'JSON object sent to Bland as dispatch_hours by "Send call with agent" when its own Dispatch hours field is empty, e.g. {"start":"09:00","end":"17:00"}.',
    required: false,
  },
  twilioEncryptionKey: {
    key: 'twilioEncryptionKey',
    label: 'Twilio encryption key',
    obfuscated: true,
    description:
      'For calls from your own Twilio numbers: the encrypted key Bland gives you for your Twilio account. Sent only as the encrypted_key request header by "Send call with agent" and "Send call with pathway". "Send call with pathway" still sends "Other data" in the request body unchanged.',
    required: false,
  },
} satisfies Record<string, Setting>

export const SettingsValidationSchema = z.object({
  apiKey: z.string().min(1),
  signingSecret: z.string().optional(),
  defaultTimezone: z.string().optional(),
  defaultDispatchHours: z.string().optional(),
  twilioEncryptionKey: z.string().optional(),
} satisfies Record<keyof typeof settings, ZodType>)

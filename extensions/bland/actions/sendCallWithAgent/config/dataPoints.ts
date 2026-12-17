import { type DataPointDefinition } from '@awell-health/extensions-core'

export const dataPoints = {
  call_id: {
    key: 'call_id',
    valueType: 'string',
  },
  /** When the call is scheduled to go out, ISO 8601 in UTC. */
  scheduled_time: {
    key: 'scheduled_time',
    valueType: 'string',
  },
} satisfies Record<string, DataPointDefinition>

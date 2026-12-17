import { isEmpty } from 'lodash'
import { z } from 'zod'
import { assertValidTimeZone } from './zonedTime'

/** Bland's own default when a call has no timezone. */
export const DEFAULT_BLAND_TIMEZONE = 'America/Los_Angeles'

const DispatchHoursSchema = z.record(z.string(), z.string())

const parseDispatchHoursSetting = (
  value: string,
): Record<string, string> => {
  try {
    return DispatchHoursSchema.parse(JSON.parse(value))
  } catch {
    throw new Error(
      'The defaultDispatchHours setting must be a JSON object of strings, e.g. {"start":"09:00","end":"17:00"}',
    )
  }
}

/**
 * Field over setting over default, for the call's timezone and dispatch hours.
 * Empty field values count as unset.
 */
export const resolveCallDefaults = ({
  fieldTimezone,
  fieldDispatchHours,
  settings,
}: {
  fieldTimezone?: string
  fieldDispatchHours?: Record<string, unknown>
  settings: { defaultTimezone?: string; defaultDispatchHours?: string }
}): { timeZone: string; dispatchHours?: Record<string, string> } => {
  const timeZone =
    [fieldTimezone, settings.defaultTimezone]
      .map((tz) => tz?.trim())
      .find((tz) => tz !== undefined && tz !== '') ?? DEFAULT_BLAND_TIMEZONE
  assertValidTimeZone(timeZone)

  let dispatchHours: Record<string, string> | undefined
  if (fieldDispatchHours !== undefined && !isEmpty(fieldDispatchHours)) {
    dispatchHours = DispatchHoursSchema.parse(fieldDispatchHours)
  } else if (
    settings.defaultDispatchHours !== undefined &&
    settings.defaultDispatchHours.trim() !== ''
  ) {
    dispatchHours = parseDispatchHoursSetting(settings.defaultDispatchHours)
  }

  return { timeZone, dispatchHours }
}

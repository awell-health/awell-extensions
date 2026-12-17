import { isEmpty } from 'lodash'
import { z } from 'zod'
import { canonicalTimeZone } from './zonedTime'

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

const nonEmptyString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined

/**
 * Field, then "Other data", then setting, then default, for the call's
 * timezone and dispatch hours. Empty values count as unset. The timezone is
 * returned in ICU's canonical form.
 */
export const resolveCallDefaults = ({
  fieldTimezone,
  fieldDispatchHours,
  otherData,
  settings,
}: {
  fieldTimezone?: string
  fieldDispatchHours?: Record<string, unknown>
  otherData?: Record<string, unknown>
  settings: { defaultTimezone?: string; defaultDispatchHours?: string }
}): { timeZone: string; dispatchHours?: Record<string, string> } => {
  const timeZone = canonicalTimeZone(
    [fieldTimezone, otherData?.timezone, settings.defaultTimezone]
      .map(nonEmptyString)
      .find((tz) => tz !== undefined) ?? DEFAULT_BLAND_TIMEZONE,
  )

  const fieldOrOtherData = [fieldDispatchHours, otherData?.dispatch_hours].find(
    (value) => value !== undefined && value !== null && !isEmpty(value),
  )

  let dispatchHours: Record<string, string> | undefined
  if (fieldOrOtherData !== undefined) {
    dispatchHours = DispatchHoursSchema.parse(fieldOrOtherData)
  } else if (
    settings.defaultDispatchHours !== undefined &&
    settings.defaultDispatchHours.trim() !== ''
  ) {
    dispatchHours = parseDispatchHoursSetting(settings.defaultDispatchHours)
  }

  return { timeZone, dispatchHours }
}

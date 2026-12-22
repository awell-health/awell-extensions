import { isEmpty } from 'lodash'
import { z } from 'zod'
import { nonEmptyString } from '../nonEmptyString'

/** Bland's own default when a call has no timezone. */
export const DEFAULT_BLAND_TIMEZONE = 'America/Los_Angeles'

const DispatchHoursSchema = z.record(z.string(), z.string())

/** `value` as dispatch hours, or an error naming where it came from. */
const parseDispatchHours = (
  value: unknown,
  source: string,
): Record<string, string> => {
  try {
    return DispatchHoursSchema.parse(
      typeof value === 'string' ? JSON.parse(value) : value,
    )
  } catch {
    throw new Error(
      `${source} must be a JSON object of strings, e.g. {"start":"09:00","end":"17:00"}`,
    )
  }
}

/**
 * The name ICU uses for `timeZone`, e.g. `America/Indiana/Indianapolis` →
 * `America/Indianapolis`: the Bland request schema only accepts that form.
 * Also rejects an unknown name, which date-fns-tz would turn into an
 * "Invalid time value" error.
 */
const canonicalTimeZone = (timeZone: string): string => {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone }).resolvedOptions()
      .timeZone
  } catch {
    throw new Error(`Invalid timezone: ${timeZone}`)
  }
}

/**
 * Field, then "Other data", then setting, then default, for the call's
 * timezone and dispatch hours. Empty values count as unset. The timezone is
 * returned in ICU's canonical form; `timeZoneIsDefault` says none was set.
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
}): {
  timeZone: string
  timeZoneIsDefault: boolean
  dispatchHours?: Record<string, string>
} => {
  const setTimeZone = [
    fieldTimezone,
    otherData?.timezone,
    settings.defaultTimezone,
  ]
    .map(nonEmptyString)
    .find((tz) => tz !== undefined)
  const timeZone = canonicalTimeZone(setTimeZone ?? DEFAULT_BLAND_TIMEZONE)

  const dispatchHoursSource = [
    { value: fieldDispatchHours, source: 'The Dispatch hours field' },
    { value: otherData?.dispatch_hours, source: 'dispatch_hours in Other data' },
    {
      value: nonEmptyString(settings.defaultDispatchHours),
      source: 'The defaultDispatchHours setting',
    },
  ].find(({ value }) => !isEmpty(value))
  const dispatchHours =
    dispatchHoursSource === undefined
      ? undefined
      : parseDispatchHours(dispatchHoursSource.value, dispatchHoursSource.source)

  return {
    timeZone,
    timeZoneIsDefault: setTimeZone === undefined,
    dispatchHours,
  }
}

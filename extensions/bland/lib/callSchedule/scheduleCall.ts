import { addDays, format, isWeekend, parseISO } from 'date-fns'
import { formatInTimeZone, zonedTimeToUtc } from 'date-fns-tz'
import { isUsFederalHoliday } from '../../../../src/utils'

export interface ScheduleCallOptions {
  /** Local time of day in `timeZone`, 24-hour `H:MM` or `HH:MM`. */
  callTime: string
  /** Minimum lead time before `callTime` for a same-day call. */
  bufferMinutes: number
  timeZone: string
  /** Move the call off weekends, observed US federal holidays and Christmas Eve. */
  skipHolidaysAndWeekends: boolean
}

/** Bland's `start_time` format: `YYYY-MM-DD HH:MM:SS ±HH:MM`. */
const BLAND_START_TIME_FORMAT = 'yyyy-MM-dd HH:mm:ss xxx'

/** Dates are `yyyy-MM-dd` calendar dates in the call's timezone. */
const nextDay = (date: string): string =>
  format(addDays(parseISO(date), 1), 'yyyy-MM-dd')

const isWorkday = (date: string): boolean =>
  !isWeekend(parseISO(date)) && !isUsFederalHoliday(date)

/**
 * `callTime` today if today is a call day and `now` is before the call time
 * minus the buffer; otherwise `callTime` on the next call day.
 */
export const scheduleCall = (
  now: Date,
  {
    callTime,
    bufferMinutes,
    timeZone,
    skipHolidaysAndWeekends,
  }: ScheduleCallOptions,
): { startTime: Date; blandStartTime: string } => {
  const isCallDay = (date: string): boolean =>
    !skipHolidaysAndWeekends || isWorkday(date)
  const callAt = (date: string): Date =>
    zonedTimeToUtc(`${date} ${callTime.padStart(5, '0')}`, timeZone)

  let date = formatInTimeZone(now, timeZone, 'yyyy-MM-dd')
  const cutoff = callAt(date).getTime() - bufferMinutes * 60_000
  if (!isCallDay(date) || now.getTime() >= cutoff) {
    do {
      date = nextDay(date)
    } while (!isCallDay(date))
  }

  const startTime = callAt(date)
  return {
    startTime,
    blandStartTime: formatInTimeZone(startTime, timeZone, BLAND_START_TIME_FORMAT),
  }
}

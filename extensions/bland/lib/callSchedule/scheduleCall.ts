import { isWorkday } from './workdays'
import {
  addDays,
  formatBlandStartTime,
  getZonedParts,
  type LocalDate,
  zonedWallTimeToUtc,
} from './zonedTime'

export interface ScheduleCallOptions {
  /** Local time of day in `timeZone`, 24-hour `H:MM` or `HH:MM`. */
  callTime: string
  /** Minimum lead time before `callTime` for a same-day call. */
  bufferMinutes: number
  timeZone: string
}

/**
 * Today at `callTime` if today is a workday and `now` is before the call time
 * minus the buffer; otherwise `callTime` on the next workday.
 */
export const scheduleCall = (
  now: Date,
  { callTime, bufferMinutes, timeZone }: ScheduleCallOptions,
): { startTime: Date; blandStartTime: string } => {
  const [hour, minute] = callTime.split(':').map(Number)
  const today: LocalDate = getZonedParts(now, timeZone)

  const cutoff =
    zonedWallTimeToUtc(today, hour, minute, timeZone).getTime() -
    bufferMinutes * 60_000

  let target = today
  if (!isWorkday(today) || now.getTime() >= cutoff) {
    do {
      target = addDays(target, 1)
    } while (!isWorkday(target))
  }

  const startTime = zonedWallTimeToUtc(target, hour, minute, timeZone)
  return { startTime, blandStartTime: formatBlandStartTime(startTime, timeZone) }
}

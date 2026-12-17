/** A calendar date with no time zone. `month` is 1–12. */
export interface LocalDate {
  year: number
  month: number
  day: number
}

export type ZonedParts = LocalDate & { hour: number; minute: number }

const MINUTE_MS = 60_000
const DAY_MS = 86_400_000

const partsFormatters = new Map<string, Intl.DateTimeFormat>()

const partsFormatter = (timeZone: string): Intl.DateTimeFormat => {
  let formatter = partsFormatters.get(timeZone)
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZoneName: 'longOffset',
    })
    partsFormatters.set(timeZone, formatter)
  }
  return formatter
}

const readParts = (
  instant: Date,
  timeZone: string,
): ZonedParts & { second: number; offset: string } => {
  const parts = partsFormatter(timeZone).formatToParts(instant)
  const get = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? ''
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour')),
    minute: Number(get('minute')),
    second: Number(get('second')),
    offset: get('timeZoneName'),
  }
}

/** `'GMT-06:00'` → `'-06:00'`; plain `'GMT'` (UTC) → `'+00:00'`. */
const toIsoOffset = (longOffset: string): string => {
  const offset = longOffset.replace('GMT', '')
  return offset === '' ? '+00:00' : offset
}

/** Minutes east of UTC for `timeZone` at instant `t`. */
const offsetMinutesAt = (t: number, timeZone: string): number => {
  const iso = toIsoOffset(readParts(new Date(t), timeZone).offset)
  const sign = iso.startsWith('-') ? -1 : 1
  const [hours, minutes] = iso.slice(1).split(':').map(Number)
  return sign * (hours * 60 + minutes)
}

/** The wall-clock date and time of `instant` in `timeZone`. */
export const getZonedParts = (instant: Date, timeZone: string): ZonedParts => {
  const { year, month, day, hour, minute } = readParts(instant, timeZone)
  return { year, month, day, hour, minute }
}

/**
 * The instant at which the wall clock in `timeZone` reads `date` `hour:minute`.
 * A time skipped by a spring-forward change is shifted forward by the gap;
 * a time repeated by a fall-back change resolves to its earlier occurrence.
 */
export const zonedWallTimeToUtc = (
  date: LocalDate,
  hour: number,
  minute: number,
  timeZone: string,
): Date => {
  const wallAsUtc = Date.UTC(date.year, date.month - 1, date.day, hour, minute)
  const before = offsetMinutesAt(wallAsUtc - DAY_MS, timeZone)
  const after = offsetMinutesAt(wallAsUtc + DAY_MS, timeZone)

  const matches = (t: number): boolean => {
    const p = getZonedParts(new Date(t), timeZone)
    return (
      p.year === date.year &&
      p.month === date.month &&
      p.day === date.day &&
      p.hour === hour &&
      p.minute === minute
    )
  }

  const candidates = [
    ...new Set([
      wallAsUtc - before * MINUTE_MS,
      wallAsUtc - after * MINUTE_MS,
    ]),
  ]
    .filter(matches)
    .sort((a, b) => a - b)

  return new Date(candidates[0] ?? wallAsUtc - before * MINUTE_MS)
}

/** Bland's `start_time` format: `YYYY-MM-DD HH:MM:SS ±HH:MM`. */
export const formatBlandStartTime = (instant: Date, timeZone: string): string => {
  const p = readParts(instant, timeZone)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${p.year}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)} ${toIsoOffset(p.offset)}`
}

export const assertValidTimeZone = (timeZone: string): void => {
  canonicalTimeZone(timeZone)
}

/**
 * The name ICU uses for `timeZone`, e.g. `America/Indiana/Indianapolis` →
 * `America/Indianapolis`. The Bland request schema only accepts that form.
 */
export const canonicalTimeZone = (timeZone: string): string => {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone }).resolvedOptions()
      .timeZone
  } catch {
    throw new Error(`Invalid timezone: ${timeZone}`)
  }
}

export const addDays = (date: LocalDate, days: number): LocalDate => {
  const d = new Date(Date.UTC(date.year, date.month - 1, date.day + days))
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  }
}

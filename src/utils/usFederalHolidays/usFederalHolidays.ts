const utc = (year: number, month: number, day: number): Date =>
  new Date(Date.UTC(year, month - 1, day))

/** Saturday → the Friday before; Sunday → the Monday after. */
const observed = (year: number, month: number, day: number): Date => {
  const actual = utc(year, month, day)
  const dow = actual.getUTCDay()
  if (dow === 0) return utc(year, month, day + 1)
  if (dow === 6) return utc(year, month, day - 1)
  return actual
}

/** The nth `weekday` (0 = Sunday) of `month`. */
const nth = (year: number, month: number, weekday: number, n: number): Date => {
  const firstDow = utc(year, month, 1).getUTCDay()
  return utc(year, month, 1 + ((7 + weekday - firstDow) % 7) + (n - 1) * 7)
}

/** The last `weekday` of `month`. */
const last = (year: number, month: number, weekday: number): Date => {
  const lastOfMonth = utc(year, month + 1, 0)
  const lastDow = lastOfMonth.getUTCDay()
  return utc(
    year,
    month,
    lastOfMonth.getUTCDate() - ((7 + lastDow - weekday) % 7),
  )
}

const cache = new Map<number, Set<string>>()

/** Observed US federal holidays plus Christmas Eve in `year`, as `yyyy-MM-dd`. */
const holidaysOf = (year: number): Set<string> => {
  let holidays = cache.get(year)
  if (holidays === undefined) {
    holidays = new Set(
      [
        observed(year, 1, 1), // New Year's Day
        observed(year + 1, 1, 1), // next New Year's Day, observed on Dec 31
        nth(year, 1, 1, 3), // Martin Luther King Jr. Day
        nth(year, 2, 1, 3), // Presidents' Day
        last(year, 5, 1), // Memorial Day
        observed(year, 6, 19), // Juneteenth
        observed(year, 7, 4), // Independence Day
        nth(year, 9, 1, 1), // Labor Day
        nth(year, 10, 1, 2), // Columbus Day
        observed(year, 11, 11), // Veterans Day
        nth(year, 11, 4, 4), // Thanksgiving
        utc(year, 12, 24), // Christmas Eve, no observed rollover
        observed(year, 12, 25), // Christmas Day
      ].map((d) => d.toISOString().slice(0, 10)),
    )
    cache.set(year, holidays)
  }
  return holidays
}

/**
 * Whether `date` (`yyyy-MM-dd`, a calendar date with no time zone) is an
 * observed US federal holiday or Christmas Eve.
 */
export const isUsFederalHoliday = (date: string): boolean =>
  holidaysOf(Number(date.slice(0, 4))).has(date)

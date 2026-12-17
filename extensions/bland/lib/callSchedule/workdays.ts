import { type LocalDate } from './zonedTime'

/**
 * Observed US federal holidays plus Christmas Eve: the same list as the
 * dateHelpers extension's getNextWorkday action.
 */
const holidaysOf = (year: number): string[] => {
  const key = (d: Date): string =>
    `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`
  const utc = (m: number, d: number, y = year): Date =>
    new Date(Date.UTC(y, m - 1, d))

  /** Saturday → the Friday before; Sunday → the Monday after. */
  const observed = (m: number, d: number, y = year): Date => {
    const actual = utc(m, d, y)
    const dow = actual.getUTCDay()
    if (dow === 0) return utc(m, d + 1, y)
    if (dow === 6) return utc(m, d - 1, y)
    return actual
  }

  /** The nth `weekday` (0 = Sunday) of month `m`. */
  const nth = (m: number, weekday: number, n: number): Date => {
    const firstDow = utc(m, 1).getUTCDay()
    return utc(m, 1 + ((7 + weekday - firstDow) % 7) + (n - 1) * 7)
  }

  /** The last `weekday` of month `m`. */
  const last = (m: number, weekday: number): Date => {
    const lastOfMonth = utc(m + 1, 0)
    const lastDow = lastOfMonth.getUTCDay()
    return utc(m, lastOfMonth.getUTCDate() - ((7 + lastDow - weekday) % 7))
  }

  return [
    observed(1, 1), // New Year's Day
    observed(1, 1, year + 1), // next New Year's Day, observed on Dec 31
    nth(1, 1, 3), // Martin Luther King Jr. Day
    nth(2, 1, 3), // Presidents' Day
    last(5, 1), // Memorial Day
    observed(6, 19), // Juneteenth
    observed(7, 4), // Independence Day
    nth(9, 1, 1), // Labor Day
    nth(10, 1, 2), // Columbus Day
    observed(11, 11), // Veterans Day
    nth(11, 4, 4), // Thanksgiving
    utc(12, 24), // Christmas Eve, no observed rollover
    observed(12, 25), // Christmas Day
  ].map(key)
}

export const isWorkday = (date: LocalDate): boolean => {
  const dow = new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay()
  if (dow === 0 || dow === 6) return false
  return !holidaysOf(date.year).includes(
    `${date.year}-${date.month}-${date.day}`,
  )
}

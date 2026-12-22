import { isUsFederalHoliday } from './usFederalHolidays'

describe('isUsFederalHoliday', () => {
  it.each([
    ['2026-01-01', "New Year's Day"],
    ['2026-01-19', 'Martin Luther King Jr. Day'],
    ['2026-02-16', "Presidents' Day"],
    ['2026-05-25', 'Memorial Day'],
    ['2026-06-19', 'Juneteenth'],
    ['2027-06-18', 'Juneteenth observed (June 19 is a Saturday)'],
    ['2026-07-03', 'Independence Day observed (July 4 is a Saturday)'],
    ['2027-07-05', 'Independence Day observed (July 4 is a Sunday)'],
    ['2026-09-07', 'Labor Day'],
    ['2026-10-12', 'Columbus Day'],
    ['2026-11-11', 'Veterans Day'],
    ['2026-11-26', 'Thanksgiving'],
    ['2026-12-24', 'Christmas Eve'],
    ['2026-12-25', 'Christmas Day'],
    ['2027-12-31', "New Year's Day 2028 observed on Friday"],
  ])('is true on %s (%s)', (date) => {
    expect(isUsFederalHoliday(date)).toBe(true)
  })

  it.each(['2026-01-26', '2026-12-23', '2026-07-02', '2026-07-04'])(
    'is false on %s',
    (date) => {
      expect(isUsFederalHoliday(date)).toBe(false)
    },
  )
})

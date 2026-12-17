import { isWorkday } from '../workdays'

const d = (iso: string): { year: number; month: number; day: number } => {
  const [year, month, day] = iso.split('-').map(Number)
  return { year, month, day }
}

describe('isWorkday', () => {
  it.each([
    ['2026-01-31', 'Saturday'],
    ['2026-02-01', 'Sunday'],
    ['2026-12-24', 'Christmas Eve'],
    ['2026-12-25', 'Christmas Day'],
    ['2026-11-26', 'Thanksgiving'],
    ['2026-07-03', 'Independence Day observed (July 4 is a Saturday)'],
    ['2027-07-05', 'Independence Day observed (July 4 is a Sunday)'],
    ['2027-06-18', 'Juneteenth observed'],
    ['2027-12-31', "New Year's Day 2028 observed on Friday"],
    ['2026-01-19', 'Martin Luther King Jr. Day'],
  ])('is false on %s (%s)', (iso) => {
    expect(isWorkday(d(iso))).toBe(false)
  })

  it.each(['2026-01-26', '2026-12-23', '2026-07-02'])(
    'is true on %s',
    (iso) => {
      expect(isWorkday(d(iso))).toBe(true)
    },
  )
})

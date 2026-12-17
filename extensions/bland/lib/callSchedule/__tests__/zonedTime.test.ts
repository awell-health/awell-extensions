import {
  addDays,
  assertValidTimeZone,
  formatBlandStartTime,
  getZonedParts,
  zonedWallTimeToUtc,
} from '../zonedTime'

describe('getZonedParts', () => {
  const instant = new Date('2026-01-15T18:00:00Z')

  it('reads the wall-clock date and time in America/Chicago', () => {
    expect(getZonedParts(instant, 'America/Chicago')).toEqual({
      year: 2026,
      month: 1,
      day: 15,
      hour: 12,
      minute: 0,
    })
  })

  it('rolls the date forward in Asia/Tokyo', () => {
    expect(getZonedParts(instant, 'Asia/Tokyo')).toEqual({
      year: 2026,
      month: 1,
      day: 16,
      hour: 3,
      minute: 0,
    })
  })
})

describe('zonedWallTimeToUtc', () => {
  it('converts Central standard time', () => {
    expect(
      zonedWallTimeToUtc(
        { year: 2026, month: 1, day: 26 },
        11,
        0,
        'America/Chicago',
      ).toISOString(),
    ).toBe('2026-01-26T17:00:00.000Z')
  })

  it('converts Central daylight time', () => {
    expect(
      zonedWallTimeToUtc(
        { year: 2026, month: 7, day: 15 },
        11,
        0,
        'America/Chicago',
      ).toISOString(),
    ).toBe('2026-07-15T16:00:00.000Z')
  })

  it('converts Pacific/Auckland in daylight time (+13), crossing the date line', () => {
    expect(
      zonedWallTimeToUtc(
        { year: 2026, month: 1, day: 15 },
        9,
        0,
        'Pacific/Auckland',
      ).toISOString(),
    ).toBe('2026-01-14T20:00:00.000Z')
  })

  it('shifts a time in the spring-forward gap forward by the gap', () => {
    // 02:30 does not exist on 2027-03-14 in Chicago; 03:30 CDT is 08:30Z
    expect(
      zonedWallTimeToUtc(
        { year: 2027, month: 3, day: 14 },
        2,
        30,
        'America/Chicago',
      ).toISOString(),
    ).toBe('2027-03-14T08:30:00.000Z')
  })

  it('takes the earlier occurrence of an ambiguous fall-back time', () => {
    // 01:30 happens twice on 2027-11-07 in Chicago; the CDT one is 06:30Z
    expect(
      zonedWallTimeToUtc(
        { year: 2027, month: 11, day: 7 },
        1,
        30,
        'America/Chicago',
      ).toISOString(),
    ).toBe('2027-11-07T06:30:00.000Z')
  })
})

describe('formatBlandStartTime', () => {
  it.each([
    ['2026-01-26T17:00:00Z', 'America/Chicago', '2026-01-26 11:00:00 -06:00'],
    ['2026-01-26T05:30:00Z', 'Asia/Kolkata', '2026-01-26 11:00:00 +05:30'],
    ['2026-01-26T11:00:00Z', 'UTC', '2026-01-26 11:00:00 +00:00'],
  ])('formats %s in %s as %s', (iso, timeZone, expected) => {
    expect(formatBlandStartTime(new Date(iso), timeZone)).toBe(expected)
  })
})

describe('assertValidTimeZone', () => {
  it('throws for an unknown IANA name', () => {
    expect(() => {
      assertValidTimeZone('Mars/Olympus')
    }).toThrow(/Invalid timezone: Mars\/Olympus/)
  })

  it('accepts a known IANA name', () => {
    expect(() => {
      assertValidTimeZone('America/Chicago')
    }).not.toThrow()
  })
})

describe('addDays', () => {
  it('crosses a year boundary', () => {
    expect(addDays({ year: 2026, month: 12, day: 31 }, 1)).toEqual({
      year: 2027,
      month: 1,
      day: 1,
    })
  })
})

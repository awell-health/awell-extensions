import { scheduleCall } from '../scheduleCall'

describe('scheduleCall', () => {
  describe('skipping US federal holidays and weekends', () => {
    it.each([
      // now (UTC), callTime, bufferMinutes, timeZone, expected start_time
      ['2026-01-26T15:00:00Z', '11:00', 10, 'America/Chicago', '2026-01-26 11:00:00 -06:00'], // Mon 09:00
      ['2026-01-26T16:49:00Z', '11:00', 10, 'America/Chicago', '2026-01-26 11:00:00 -06:00'], // a minute before the cutoff
      ['2026-01-26T16:50:00Z', '11:00', 10, 'America/Chicago', '2026-01-27 11:00:00 -06:00'], // exactly at the cutoff
      ['2026-01-26T15:59:00Z', '11:00', 60, 'America/Chicago', '2026-01-26 11:00:00 -06:00'], // 1h buffer, 09:59
      ['2026-01-26T16:00:00Z', '11:00', 60, 'America/Chicago', '2026-01-27 11:00:00 -06:00'], // 1h buffer, 10:00
      ['2026-01-26T06:00:00Z', '08:00', 600, 'America/Chicago', '2026-01-27 08:00:00 -06:00'], // buffer reaches back past midnight
      ['2026-01-27T05:00:00Z', '09:00', 10, 'America/Chicago', '2026-01-27 09:00:00 -06:00'], // Mon 23:00 local is Tue in UTC
      ['2026-01-31T03:00:00Z', '23:00', 10, 'America/Chicago', '2026-01-30 23:00:00 -06:00'], // Fri 21:00 local, already Sat in UTC
      ['2026-01-30T21:00:00Z', '14:30', 60, 'America/Chicago', '2026-02-02 14:30:00 -06:00'], // Friday after the cutoff → Monday
      ['2026-01-31T15:00:00Z', '11:00', 10, 'America/Chicago', '2026-02-02 11:00:00 -06:00'], // Saturday → Monday
      ['2026-11-26T13:00:00Z', '11:00', 10, 'America/Chicago', '2026-11-27 11:00:00 -06:00'], // Thanksgiving, before the cutoff → Friday
      ['2026-12-23T18:00:00Z', '11:00', 10, 'America/Chicago', '2026-12-28 11:00:00 -06:00'], // skips Christmas Eve, Christmas and the weekend
      ['2026-12-31T17:00:00Z', '11:00', 10, 'America/Chicago', '2027-01-04 11:00:00 -06:00'], // year boundary, New Year's Day
      ['2026-07-15T14:00:00Z', '14:30', 60, 'America/Chicago', '2026-07-15 14:30:00 -05:00'], // daylight time
      ['2026-01-26T16:00:00Z', '9:00', 30, 'America/Los_Angeles', '2026-01-26 09:00:00 -08:00'], // single-digit hour
      ['2026-01-26T13:00:00Z', '09:00', 30, 'America/New_York', '2026-01-26 09:00:00 -05:00'],
      ['2026-01-26T00:00:00Z', '11:00', 10, 'Asia/Tokyo', '2026-01-26 11:00:00 +09:00'],
      ['2026-01-26T04:00:00Z', '11:00', 10, 'Asia/Kolkata', '2026-01-26 11:00:00 +05:30'], // half-hour offset
      ['2026-01-26T12:00:00Z', '11:00', 10, 'America/St_Johns', '2026-01-26 11:00:00 -03:30'], // negative half-hour offset
      ['2026-01-25T20:00:00Z', '11:00', 10, 'Pacific/Auckland', '2026-01-26 11:00:00 +13:00'],
      ['2026-01-26T08:00:00Z', '11:00', 10, 'UTC', '2026-01-26 11:00:00 +00:00'],
      ['2027-03-12T20:00:00Z', '02:30', 10, 'America/Chicago', '2027-03-15 02:30:00 -05:00'], // across the spring-forward weekend
      ['2026-10-02T12:00:00Z', '09:00', 10, 'Australia/Sydney', '2026-10-05 09:00:00 +11:00'], // across Sydney's spring-forward weekend
    ])(
      'at %s with callTime %s and a %i-minute buffer in %s → %s',
      (now, callTime, bufferMinutes, timeZone, expected) => {
        expect(
          scheduleCall(new Date(now), {
            callTime,
            bufferMinutes,
            timeZone,
            skipHolidaysAndWeekends: true,
          }).blandStartTime,
        ).toBe(expected)
      },
    )
  })

  describe('calling on any day', () => {
    it.each([
      ['2026-01-31T15:00:00Z', '11:00', 10, 'America/Chicago', '2026-01-31 11:00:00 -06:00'], // Saturday stays Saturday
      ['2026-01-30T21:00:00Z', '14:30', 60, 'America/Chicago', '2026-01-31 14:30:00 -06:00'], // Friday after the cutoff → Saturday
      ['2026-12-24T15:00:00Z', '11:00', 10, 'America/Chicago', '2026-12-24 11:00:00 -06:00'], // Christmas Eve stays
      ['2027-03-13T20:00:00Z', '03:30', 10, 'America/Chicago', '2027-03-14 03:30:00 -05:00'], // spring-forward Sunday, after the jump
      ['2027-03-13T20:00:00Z', '02:30', 10, 'America/Chicago', '2027-03-14 01:30:00 -06:00'], // a time the jump skips: date-fns-tz moves it back an hour
      ['2027-11-06T20:00:00Z', '01:30', 10, 'America/Chicago', '2027-11-07 01:30:00 -05:00'], // a time the fall-back repeats: the first one
    ])(
      'at %s with callTime %s and a %i-minute buffer in %s → %s',
      (now, callTime, bufferMinutes, timeZone, expected) => {
        expect(
          scheduleCall(new Date(now), {
            callTime,
            bufferMinutes,
            timeZone,
            skipHolidaysAndWeekends: false,
          }).blandStartTime,
        ).toBe(expected)
      },
    )
  })

  it('returns the instant that blandStartTime names', () => {
    const { startTime } = scheduleCall(new Date('2026-01-26T15:00:00Z'), {
      callTime: '11:00',
      bufferMinutes: 10,
      timeZone: 'America/Chicago',
      skipHolidaysAndWeekends: true,
    })
    expect(startTime.toISOString()).toBe('2026-01-26T17:00:00.000Z')
  })
})

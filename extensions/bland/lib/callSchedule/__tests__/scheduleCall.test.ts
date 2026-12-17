import { scheduleCall } from '../scheduleCall'

describe('scheduleCall', () => {
  it.each([
    // now (UTC), callTime, bufferMinutes, timeZone, expected start_time
    ['2026-01-26T15:00:00Z', '11:00', 10, 'America/Chicago', '2026-01-26 11:00:00 -06:00'], // Mon 09:00
    ['2026-01-26T16:49:00Z', '11:00', 10, 'America/Chicago', '2026-01-26 11:00:00 -06:00'], // a minute before the cutoff
    ['2026-01-26T16:50:00Z', '11:00', 10, 'America/Chicago', '2026-01-27 11:00:00 -06:00'], // exactly at the cutoff
    ['2026-01-26T15:59:00Z', '11:00', 60, 'America/Chicago', '2026-01-26 11:00:00 -06:00'], // 1h buffer, 09:59
    ['2026-01-26T16:00:00Z', '11:00', 60, 'America/Chicago', '2026-01-27 11:00:00 -06:00'], // 1h buffer, 10:00
    ['2026-01-26T06:00:00Z', '08:00', 600, 'America/Chicago', '2026-01-27 08:00:00 -06:00'], // buffer reaches back past midnight
    ['2026-01-30T21:00:00Z', '14:30', 60, 'America/Chicago', '2026-02-02 14:30:00 -06:00'], // Friday after the cutoff → Monday
    ['2026-01-31T15:00:00Z', '11:00', 10, 'America/Chicago', '2026-02-02 11:00:00 -06:00'], // Saturday → Monday
    ['2026-12-23T18:00:00Z', '11:00', 10, 'America/Chicago', '2026-12-28 11:00:00 -06:00'], // skips Christmas Eve, Christmas and the weekend
    ['2026-12-31T17:00:00Z', '11:00', 10, 'America/Chicago', '2027-01-04 11:00:00 -06:00'], // year boundary, New Year's Day
    ['2026-07-15T14:00:00Z', '14:30', 60, 'America/Chicago', '2026-07-15 14:30:00 -05:00'], // daylight time
    ['2026-01-26T16:00:00Z', '09:00', 30, 'America/Los_Angeles', '2026-01-26 09:00:00 -08:00'],
    ['2026-01-26T13:00:00Z', '09:00', 30, 'America/New_York', '2026-01-26 09:00:00 -05:00'],
    ['2026-01-26T00:00:00Z', '11:00', 10, 'Asia/Tokyo', '2026-01-26 11:00:00 +09:00'],
    ['2026-01-25T20:00:00Z', '11:00', 10, 'Pacific/Auckland', '2026-01-26 11:00:00 +13:00'],
    ['2027-03-12T20:00:00Z', '02:30', 10, 'America/Chicago', '2027-03-15 02:30:00 -05:00'], // across the spring-forward weekend
  ])(
    'at %s with callTime %s and a %i-minute buffer in %s → %s',
    (now, callTime, bufferMinutes, timeZone, expected) => {
      expect(
        scheduleCall(new Date(now), { callTime, bufferMinutes, timeZone })
          .blandStartTime,
      ).toBe(expected)
    },
  )

  it('returns the instant that blandStartTime names', () => {
    const { startTime } = scheduleCall(new Date('2026-01-26T15:00:00Z'), {
      callTime: '11:00',
      bufferMinutes: 10,
      timeZone: 'America/Chicago',
    })
    expect(startTime.toISOString()).toBe('2026-01-26T17:00:00.000Z')
  })
})

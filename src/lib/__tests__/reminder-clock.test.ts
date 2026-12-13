import { describe, expect, it } from 'vitest'
import { clockParts, isDueNow, nearbyTimeStrings } from '../reminder-clock'

describe('clockParts', () => {
  it('returns ET date/time for a known UTC instant', () => {
    // 2026-08-23 12:05 UTC = 08:05 America/New_York (EDT, UTC-4)
    const now = new Date('2026-08-23T12:05:00.000Z')
    const c = clockParts('America/New_York', now)
    expect(c.dateStr).toBe('2026-08-23')
    expect(c.timeStr).toBe('08:05')
    expect(c.prevTimeStr).toBe('08:04')
    expect(c.isoDate).toBe('2026-08-23T00:00:00.000Z')
  })

  it('rolls the previous minute across midnight', () => {
    // 2026-08-24 04:00 UTC = 00:00 ET
    const now = new Date('2026-08-24T04:00:00.000Z')
    const c = clockParts('America/New_York', now)
    expect(c.dateStr).toBe('2026-08-24')
    expect(c.timeStr).toBe('00:00')
    expect(c.prevDateStr).toBe('2026-08-23')
    expect(c.prevTimeStr).toBe('23:59')
  })

  it('isDueNow matches current, previous minute, and the cron-drift lag window', () => {
    const c = clockParts('America/New_York', new Date('2026-08-23T12:05:00.000Z'))
    expect(isDueNow('08:05', c)).toBe(true) // current minute
    expect(isDueNow('08:04', c)).toBe(true) // previous minute
    expect(isDueNow('08:00', c)).toBe(true) // within 5-min GitHub Actions / Hobby cron drift window
    expect(isDueNow('07:58', c)).toBe(false) // outside the window — stale, must not re-fire
    expect(isDueNow('09:00', c)).toBe(false) // future — not due
  })
})

describe('timezone formatter reuse', () => {
  it('keeps local dates separate across zones and repeated calls', () => {
    const now = new Date('2026-12-31T18:30:00Z')
    for (let i = 0; i < 3; i++) {
      expect(clockParts('Asia/Kolkata', now)).toMatchObject({
        dateStr: '2027-01-01', timeStr: '00:00', prevTimeStr: '23:59',
      })
      expect(clockParts('America/New_York', now).timeStr).toBe('13:30')
    }
  })

  it('uses the offset for each instant across both DST transitions', () => {
    const zone = 'America/New_York'
    expect(nearbyTimeStrings(zone, new Date('2026-03-08T07:00:00Z'), 1))
      .toEqual(['03:00', '01:59'])
    expect(nearbyTimeStrings(zone, new Date('2026-11-01T06:00:00Z'), 1))
      .toEqual(['01:00', '01:59'])
  })

  it('preserves results after cache eviction and an invalid timezone', () => {
    const now = new Date('2026-08-23T12:05:00Z')
    const before = clockParts('UTC', now)
    for (const zone of Intl.supportedValuesOf('timeZone').slice(0, 80)) clockParts(zone, now)
    expect(() => clockParts('Invalid/Test', now)).toThrow(RangeError)
    expect(clockParts('UTC', now)).toEqual(before)
  })
})

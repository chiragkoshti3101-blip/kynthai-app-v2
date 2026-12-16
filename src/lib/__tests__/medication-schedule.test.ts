import { describe, expect, it } from 'vitest'
import {
  isMedicationDueOnDate, parseLegacyFrequency, resolveSchedule, scheduleFieldsForWrite,
} from '../medication-schedule'

// 2026-11-16 is a Monday, 2026-11-18 a Wednesday.
const MON = '2026-11-16'
const TUE = '2026-11-17'
const WED = '2026-11-18'
const NEXT_MON = '2026-11-23'

describe('isMedicationDueOnDate — schedule matrix (C5)', () => {
  it('daily is due every day, including legacy rows with no structured fields', () => {
    for (const med of [
      { scheduleType: 'daily' },
      { frequency: 'Daily' },
      { frequency: 'Twice daily' },
      { frequency: 'Custom' },
      { frequency: 'something unrecognised' },
      {},
    ]) {
      expect(isMedicationDueOnDate(med, MON)).toBe(true)
      expect(isMedicationDueOnDate(med, TUE)).toBe(true)
    }
  })

  it('weekly is due only on its days of week', () => {
    const med = { scheduleType: 'weekly', daysOfWeek: [1, 3], startDate: MON }
    expect(isMedicationDueOnDate(med, MON)).toBe(true)
    expect(isMedicationDueOnDate(med, TUE)).toBe(false)
    expect(isMedicationDueOnDate(med, WED)).toBe(true)
    expect(isMedicationDueOnDate(med, NEXT_MON)).toBe(true)
  })

  it('legacy Weekly anchors to the creation weekday, not daily', () => {
    const med = { frequency: 'Weekly', createdAt: new Date(`${MON}T12:00:00Z`) }
    expect(isMedicationDueOnDate(med, MON)).toBe(true)
    expect(isMedicationDueOnDate(med, TUE)).toBe(false)
    expect(isMedicationDueOnDate(med, NEXT_MON)).toBe(true)
  })

  it('every other day alternates, across a month boundary', () => {
    const med = { scheduleType: 'interval', intervalDays: 2, startDate: '2026-01-30' }
    expect(isMedicationDueOnDate(med, '2026-01-30')).toBe(true)
    expect(isMedicationDueOnDate(med, '2026-01-31')).toBe(false)
    expect(isMedicationDueOnDate(med, '2026-02-01')).toBe(true)
    expect(isMedicationDueOnDate(med, '2026-02-02')).toBe(false)
    expect(isMedicationDueOnDate(med, '2026-02-03')).toBe(true)
    // Before the anchor is never due, even on the right phase.
    expect(isMedicationDueOnDate(med, '2026-01-28')).toBe(false)
  })

  it('legacy Every other day anchors phase at createdAt', () => {
    const med = { frequency: 'Every other day', createdAt: new Date(`${MON}T09:00:00Z`) }
    expect(isMedicationDueOnDate(med, MON)).toBe(true)
    expect(isMedicationDueOnDate(med, TUE)).toBe(false)
    expect(isMedicationDueOnDate(med, WED)).toBe(true)
  })

  it('PRN / as-needed is never auto-reminded', () => {
    for (const med of [
      { scheduleType: 'prn' },
      { frequency: 'As needed' },
      { frequency: 'PRN' },
    ]) {
      expect(isMedicationDueOnDate(med, MON)).toBe(false)
      expect(isMedicationDueOnDate(med, NEXT_MON)).toBe(false)
    }
  })

  it('start/end bounds are inclusive and enforced for every type', () => {
    const course = { scheduleType: 'daily', startDate: TUE, endDate: WED }
    expect(isMedicationDueOnDate(course, MON)).toBe(false)
    expect(isMedicationDueOnDate(course, TUE)).toBe(true)
    expect(isMedicationDueOnDate(course, WED)).toBe(true)
    expect(isMedicationDueOnDate(course, '2026-11-19')).toBe(false)
    const weekly = { scheduleType: 'weekly', daysOfWeek: [1], startDate: MON, endDate: MON }
    expect(isMedicationDueOnDate(weekly, MON)).toBe(true)
    expect(isMedicationDueOnDate(weekly, NEXT_MON)).toBe(false)
  })

  it('a stored scheduleType wins over contradictory frequency text', () => {
    expect(isMedicationDueOnDate({ scheduleType: 'daily', frequency: 'Weekly' }, TUE)).toBe(true)
    expect(isMedicationDueOnDate(
      { scheduleType: 'weekly', daysOfWeek: [1], frequency: 'Daily' }, TUE)).toBe(false)
  })

  it('uses the owner timezone calendar date for Date inputs', () => {
    const med = { scheduleType: 'weekly', daysOfWeek: [1] } // Mondays
    const instant = new Date('2026-11-17T04:30:00Z') // Mon 23:30 in New York
    expect(isMedicationDueOnDate(med, instant, 'America/New_York')).toBe(true)
    expect(isMedicationDueOnDate(med, instant, 'UTC')).toBe(false)
  })
})

describe('parseLegacyFrequency / resolveSchedule', () => {
  it('maps the add-medication frequency options', () => {
    expect(parseLegacyFrequency('Once daily', MON).scheduleType).toBe('daily')
    expect(parseLegacyFrequency('As needed', MON).scheduleType).toBe('prn')
    expect(parseLegacyFrequency('Every other day', MON))
      .toMatchObject({ scheduleType: 'interval', intervalDays: 2, startDate: MON })
    expect(parseLegacyFrequency('Every 3 days', MON))
      .toMatchObject({ scheduleType: 'interval', intervalDays: 3, startDate: MON })
    expect(parseLegacyFrequency('Weekly', MON))
      .toMatchObject({ scheduleType: 'weekly', daysOfWeek: [1], startDate: MON })
    expect(parseLegacyFrequency('Custom', MON).scheduleType).toBe('daily')
    expect(parseLegacyFrequency(null, MON).scheduleType).toBe('daily')
  })

  it('weekly with no stored days falls back to the start weekday', () => {
    expect(resolveSchedule({ scheduleType: 'weekly', daysOfWeek: [], startDate: WED }))
      .toMatchObject({ scheduleType: 'weekly', daysOfWeek: [3] })
  })
})

describe('scheduleFieldsForWrite (creation derivation)', () => {
  it('derives structured fields from frequency when none are supplied', () => {
    expect(scheduleFieldsForWrite({ frequency: 'Weekly' }, MON))
      .toMatchObject({ scheduleType: 'weekly', daysOfWeek: [1], startDate: MON })
    expect(scheduleFieldsForWrite({ frequency: 'Every other day' }, MON))
      .toMatchObject({ scheduleType: 'interval', intervalDays: 2, startDate: MON })
    expect(scheduleFieldsForWrite({ frequency: 'As needed' }, MON))
      .toMatchObject({ scheduleType: 'prn', daysOfWeek: [], intervalDays: null })
    expect(scheduleFieldsForWrite({ frequency: 'Once daily' }, MON))
      .toMatchObject({ scheduleType: 'daily', startDate: null, endDate: null })
  })

  it('explicit structured fields win and bounds are preserved', () => {
    expect(scheduleFieldsForWrite(
      { frequency: 'Daily', scheduleType: 'weekly', daysOfWeek: [2, 4], endDate: '2026-12-31' }, MON))
      .toMatchObject({ scheduleType: 'weekly', daysOfWeek: [2, 4], startDate: MON, endDate: '2026-12-31' })
    expect(scheduleFieldsForWrite(
      { scheduleType: 'custom', daysOfWeek: [5] }, MON))
      .toMatchObject({ scheduleType: 'weekly', daysOfWeek: [5] })
    expect(scheduleFieldsForWrite(
      { scheduleType: 'interval', intervalDays: 7, startDate: TUE }, MON))
      .toMatchObject({ scheduleType: 'interval', intervalDays: 7, startDate: TUE })
  })
})

import { describe, expect, it } from 'vitest'
import { catchupDecision, inEscalationWindow, lateMinutes } from '../reminder-staleness'

describe('reminder staleness policy (H11)', () => {
  it('sends on time and labels late catch-up', () => {
    expect(catchupDecision('08:00', '08:05')).toBe('send')
    expect(catchupDecision('08:00', '08:15')).toBe('send')
    expect(catchupDecision('08:00', '08:16')).toBe('send-late')
    expect(catchupDecision('08:00', '10:00')).toBe('send-late')
  })

  it('never fires an hours-old dose as due now', () => {
    expect(catchupDecision('08:00', '10:01')).toBe('skip-stale')
    expect(catchupDecision('08:00', '20:00')).toBe('skip-stale')
  })

  it('handles not-due and malformed times', () => {
    expect(catchupDecision('08:00', '07:59')).toBe('not-due')
    expect(catchupDecision('8am', '08:00')).toBe('not-due')
    expect(lateMinutes('08:00', '09:30')).toBe(90)
  })

  it('escalation catch-up survives a >60 minute outage', () => {
    expect(inEscalationWindow(14)).toBe(false)
    expect(inEscalationWindow(15)).toBe(true)
    expect(inEscalationWindow(90)).toBe(true)
    expect(inEscalationWindow(240)).toBe(true)
    expect(inEscalationWindow(241)).toBe(false)
  })
})

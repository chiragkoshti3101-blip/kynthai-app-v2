import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { PRICING, EARLY_ADOPTER_PRICING, EARLY_ADOPTER_INTRO_MONTHS } from '../currency'
import { entitlementsFor } from '../entitlements'
import { monthlyCapFor, capExceededBody, smsSegments } from '../usage-caps'
import { capAlertRecipients } from '../reminder-followup'
import { makeDoctorInviteSlug, isDoctorInviteSlug, doctorInviteUrl, DOCTOR_INVITE_SMS_TEMPLATE } from '../doctor-invite'

describe('Raj-approved pricing 2026-12-17', () => {
  it('Plus and Family Pro standard prices, no intro doubling', () => {
    expect(PRICING.USD.plus).toEqual({ monthly: 9.99, yearly: 79 })
    expect(PRICING.USD.family_pro).toEqual({ monthly: 19.99, yearly: 149 })
    expect(EARLY_ADOPTER_PRICING.USD.individual).toEqual(PRICING.USD.plus)
    expect(EARLY_ADOPTER_PRICING.USD.family).toEqual(PRICING.USD.family_pro)
    expect(EARLY_ADOPTER_INTRO_MONTHS).toBe(0)
  })
  it('fair-use caps per unit-economics report', () => {
    expect(monthlyCapFor('free', 'aiSearch')).toBe(10)
    expect(entitlementsFor('plus').monthlyCaps.storageBytes).toBe(2 * 1024 ** 3)
    expect(entitlementsFor('family_pro').monthlyCaps.storageBytes).toBe(10 * 1024 ** 3)
    expect(entitlementsFor('free').monthlyCaps.storageBytes).toBe(250 * 1024 ** 2)
    expect(capExceededBody('plus', 'aiChat')).toMatchObject({ code: 'FAIR_USE_LIMIT_REACHED', monthlyLimit: 300 })
  })
  it('alert caregiver cap: free/plus 1, family unlimited, patient kept', () => {
    const targets = new Map([['patient', false], ['cg1', true], ['cg2', true]])
    expect([...capAlertRecipients(targets, 'free').keys()]).toEqual(['patient', 'cg1'])
    expect([...capAlertRecipients(targets, 'plus').keys()]).toEqual(['patient', 'cg1'])
    expect([...capAlertRecipients(targets, 'family_pro').keys()]).toEqual(['patient', 'cg1', 'cg2'])
  })
  it('sms segment counting', () => {
    expect(smsSegments('x'.repeat(160))).toBe(1)
    expect(smsSegments('x'.repeat(161))).toBe(2)
    expect(smsSegments(DOCTOR_INVITE_SMS_TEMPLATE.replace('{url}', 'https://kynthai.app/dr/dr-smith-abcd1234'))).toBe(1)
  })
  it('doctor invite slug shape', () => {
    const slug = makeDoctorInviteSlug('Dr. Jane Smith')
    expect(slug).toMatch(/^dr-jane-smith-[0-9a-f]{8}$/)
    expect(isDoctorInviteSlug(slug)).toBe(true)
    expect(isDoctorInviteSlug('../etc')).toBe(false)
    expect(doctorInviteUrl('https://kynthai.app/', slug)).toBe(`https://kynthai.app/dr/${slug}`)
  })
  it('migration ships monthly RPC + waitlist + invite slug, service-role only', () => {
    const sql = fs.readFileSync(
      path.join(process.cwd(), 'prisma/migrations/20271201000000_pricing_caps_waitlist_doctor_invite/migration.sql'),
      'utf8',
    )
    expect(sql).toContain('kynthai_reserve_monthly_usage')
    expect(sql).toContain('GRANT EXECUTE')
    expect(sql).toContain('TO service_role')
    expect(sql).toContain('REVOKE ALL')
    expect(sql).toContain('"inviteSlug"')
    expect(sql).toContain('"careContext"')
  })
  it('no half-price launch offer copy in user-facing surfaces', () => {
    const surfaces = [
      'public/llms.txt', 'public/llms-full.txt',
      'src/components/kynthai/faq-data.ts',
      'src/components/kynthai/early-adopter-card.tsx',
      'src/app/press/page.tsx',
    ]
    for (const rel of surfaces) {
      const text = fs.readFileSync(path.join(process.cwd(), rel), 'utf8')
      expect(text.toLowerCase()).not.toContain('launch offer')
      expect(text).not.toContain('first 3 months at')
    }
  })
})

import { describe, expect, it, vi } from 'vitest'
import {
  lookupOpenFdaLabelWarnings,
  normalizeMedicationName,
  screenInteractions,
} from '@/lib/interaction-screening'

describe('deterministic interaction screening (H8)', () => {
  it('finds a curated pair from brand names, with severity', () => {
    const r = screenInteractions(['Coumadin 5mg', 'Advil 200mg'])
    expect(r.screening.status).toBe('complete')
    expect(r.interactions).toHaveLength(1)
    expect(r.interactions[0]?.keys.sort()).toEqual(['ibuprofen', 'warfarin'])
    expect(r.interactions[0]?.severity).toBe('severe')
    expect(r.riskLevel).toBe('high')
    expect(r.riskScore).toBeGreaterThan(0)
  })

  it('flags PDE5 + nitrate as critical', () => {
    const r = screenInteractions(['Viagra', 'Nitroglycerin'])
    expect(r.interactions[0]?.severity).toBe('critical')
    expect(r.riskLevel).toBe('critical')
  })

  it('never reports "none"/0 for an empty list — it could not check', () => {
    const r = screenInteractions([])
    expect(r.screening.status).toBe('could_not_check')
    expect(r.riskLevel).toBe('unknown')
    expect(r.riskScore).toBeNull()
    expect(r.summary).toMatch(/couldn't check/i)
  })

  it('unrecognized meds make the screen incomplete, not clean', () => {
    const r = screenInteractions(['Metformin 500mg', 'Zorblaxinib 10mg'])
    expect(r.screening.status).toBe('incomplete')
    expect(r.screening.unrecognizedMedications).toEqual(['Zorblaxinib 10mg'])
    expect(r.riskLevel).toBe('unknown')
    expect(r.riskScore).toBeNull()
    expect(r.summary).toMatch(/couldn't check|not a clean result/i)
  })

  it('recognized list with no pair is low risk, with a not-exhaustive caveat', () => {
    const r = screenInteractions(['Metformin', 'Levothyroxine'])
    expect(r.screening.status).toBe('complete')
    expect(r.interactions).toEqual([])
    expect(r.riskLevel).toBe('low')
    expect(r.summary).toMatch(/does not rule out/i)
  })

  it('deterministic allergy alerts, incl. class matches', () => {
    const r = screenInteractions(['Amoxicillin 500mg', 'Metformin'], '["Penicillin"]')
    expect(r.allergyAlerts.join(' ')).toMatch(/Amoxicillin/)
    expect(r.allergyAlerts.join(' ')).toMatch(/Penicillin/)
  })

  it('normalizes dosage/brand noise and rejects unknown names', () => {
    expect(normalizeMedicationName('Eliquis (5 mg) tablet')).toBe('apixaban')
    expect(normalizeMedicationName('Nexium 20mg')).toBe('esomeprazole')
    expect(normalizeMedicationName('Notadrug')).toBeNull()
  })
})

describe('openFDA enrichment (H8, keyless, additive only)', () => {
  it('returns label interaction text', async () => {
    const fetchFn = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ results: [{ drug_interactions: ['Warfarin interacts with…'] }] }),
    })) as unknown as typeof fetch
    const out = await lookupOpenFdaLabelWarnings(['Warfarin'], fetchFn)
    expect(out[0]?.warning).toMatch(/Warfarin interacts/)
  })

  it('throws on HTTP failure so callers mark the screen incomplete', async () => {
    const fetchFn = vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) })) as unknown as typeof fetch
    await expect(lookupOpenFdaLabelWarnings(['Warfarin'], fetchFn)).rejects.toThrow(/openFDA/)
  })
})

import { describe, expect, it } from 'vitest'
import { resolveDoctorInvite } from '../doctor-invite'

const verified = {
  verified: true,
  specialization: 'Cardiology',
  user: { name: 'Jane Smith' },
}

describe('resolveDoctorInvite', () => {
  it('resolves a verified doctor with a well-formed slug', () => {
    expect(resolveDoctorInvite('dr-jane-smith-a1b2c3d4', verified)).toEqual({
      doctorName: 'Jane Smith',
      specialization: 'Cardiology',
    })
  })

  it('returns null for an unknown slug (no profile)', () => {
    expect(resolveDoctorInvite('dr-not-a-real-doctor-xyz', null)).toBeNull()
    expect(resolveDoctorInvite('not-a-real-doctor-xyz', null)).toBeNull()
  })

  it('returns null for a malformed slug even if a profile is passed', () => {
    expect(resolveDoctorInvite('jane-smith', verified)).toBeNull()
    expect(resolveDoctorInvite('', verified)).toBeNull()
  })

  it('returns null for an unverified doctor profile', () => {
    expect(
      resolveDoctorInvite('dr-jane-smith-a1b2c3d4', { ...verified, verified: false }),
    ).toBeNull()
  })

  it('keeps a verified doctor with no display name (claim is still true)', () => {
    expect(
      resolveDoctorInvite('dr-doctor-a1b2c3d4', {
        verified: true,
        specialization: null,
        user: { name: null },
      }),
    ).toEqual({ doctorName: null, specialization: null })
  })
})

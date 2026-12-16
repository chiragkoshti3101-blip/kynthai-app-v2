/**
 * Demo-only provider-profile provisioning.
 *
 * Demo accounts are seeded as `User` rows only. Real provider accounts receive
 * their profile row from the verification submission flow (`/api/labs`,
 * `/api/doctors`), which a demo login never runs — so a demo session that opens
 * a provider portal dead-ends on a 404 ("Lab profile not found" /
 * "Doctor profile not found").
 *
 * These helpers backfill the missing row so the portal renders. They are only
 * ever called behind an `isDemoUser(user)` guard, so real accounts are never
 * touched.
 *
 * SECURITY (C3): demo provider profiles are never created in production,
 * and therefore never created `verified: true` there. A verified demo
 * doctor/lab in production could appear in provider directories and act on
 * real patients. Existing production rows must be removed/unverified via
 * docs/security/demo-account-purge-runbook.md.
 */
import { db } from './db'
import { isProductionEnvironment, type DemoEnv } from './demo-policy'

/**
 * Verification state for a newly seeded demo provider profile. Outside
 * production the demo portal requires a verified profile to render; in
 * production seeding is refused entirely (see ensure* below), so this
 * returns unverified as a fail-closed backstop.
 */
export function demoProfileVerification(env: DemoEnv = process.env): {
  verified: boolean
  verificationStatus: string
} {
  if (isProductionEnvironment(env)) {
    return { verified: false, verificationStatus: 'pending' }
  }
  return { verified: true, verificationStatus: 'approved' }
}

const DEMO_DOCTOR = {
  specialization: 'Family Medicine',
  licenseNumber: 'USMD-12345',
  experience: 12,
  consultationFee: 7500,
  videoCallEnabled: true,
  bio: 'Board-certified Family Medicine physician with 12+ years of experience in preventive care and chronic disease management.',
  rating: 4.8,
  reviewCount: 127,
  city: 'Austin, TX',
  degreeType: 'MD',
  medicalCouncil: 'American Board of Family Medicine',
  patientSlotCap: 8,
  avatarColor: 'emerald',
}

const DEMO_LAB = {
  labName: 'Kynthai Diagnostic Center',
  licenseNumber: 'USLAB-67890',
  testsOffered: JSON.stringify([
    { name: 'Complete Blood Count', price: 35 },
    { name: 'Lipid Panel', price: 49 },
    { name: 'Thyroid Panel', price: 59 },
    { name: 'Hemoglobin A1c', price: 39 },
    { name: 'Basic Metabolic Panel', price: 45 },
    { name: 'Vitamin D Test', price: 45 },
    { name: 'Urinalysis', price: 29 },
    { name: 'Liver Function Test', price: 49 },
  ]),
  rating: 4.6,
  reviewCount: 89,
  homeCollection: true,
  city: 'Austin, TX',
}

/**
 * Idempotent: creates the demo doctor profile only if the user has none.
 * Returns null in production — demo profiles are never seeded there.
 */
export async function ensureDemoDoctorProfile(userId: string) {
  if (isProductionEnvironment()) return null
  return db.doctorProfile.upsert({
    where: { userId },
    update: {},
    create: { userId, ...DEMO_DOCTOR, ...demoProfileVerification() },
  })
}

/**
 * Idempotent: creates the demo lab profile only if the user has none.
 * Returns null in production — demo profiles are never seeded there.
 */
export async function ensureDemoLabProfile(userId: string) {
  if (isProductionEnvironment()) return null
  return db.labProfile.upsert({
    where: { userId },
    update: {},
    create: { userId, ...DEMO_LAB, ...demoProfileVerification() },
  })
}

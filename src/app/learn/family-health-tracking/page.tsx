import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

import { LEGACY_FAMILY_MONTHLY_LABEL, PLUS_MONTHLY_LABEL } from '@/lib/currency';
const FAQS = [
  { q: 'What is a family health tracking app?', a: 'A family health tracking app is a digital tool that helps families monitor medications, appointments, health metrics, and care coordination for multiple family members in one place. Apps like Kynthai provide this with medication reminders, adherence tracking, and caregiver alerts.' },
  { q: 'How do I track family health records?', a: 'Use a family health app that supports multiple member profiles, medication tracking, appointment reminders, and shared health records. Kynthai provides medication tracking, adherence monitoring, and family sharing for up to 4 members.' },
  { q: 'What is the best family health management app?', a: 'The best family health management app supports multiple member profiles, medication reminders with caregiver alerts, drug interaction checking, adherence tracking, and family sharing. Kynthai offers all these features with a privacy-first approach.' },
  { q: 'Can I track medications for my entire family in one app?', a: 'Yes. Apps like Kynthai support up to 4 family member profiles, each with their own medication list, reminder schedule, and adherence tracking, all managed from a single caregiver dashboard.' },
  { q: 'How do I organize family health records?', a: 'Organize family health records by using a digital health app that stores medication lists, appointment history, and health metrics for each family member. Keep physical copies of important documents and ensure emergency information is accessible.' },
  { q: 'Is there a free family health tracking app?', a: 'Kynthai offers a free tier with 1 member profile and up to 10 medications. For up to 4 family members with full caregiver features, the Family Pro plan is available. Launch pricing offers ' + LEGACY_FAMILY_MONTHLY_LABEL + '/month for the first 3 months.' },
]

export const metadata: Metadata = {
  title: 'Family Health Tracking — How to Track & Manage Family Health Records',
  description:
    'Learn how to track and manage family health records, medications, and appointments. Best family health tracking apps and strategies for coordinating care across family members.',
  alternates: { canonical: 'https://kynthai.app/learn/family-health-tracking' },
  openGraph: {
    title: 'Family Health Tracking — Track & Manage Family Health Records',
    description: 'How to track and manage family health records, medications, and appointments for your entire family.',
    url: 'https://kynthai.app/learn/family-health-tracking',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Family Health Tracking' }],
    type: 'article',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Family Health Tracking',
    description: 'Track and manage family health records, medications, and appointments.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

export default function FamilyHealthTrackingPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/learn/family-health-tracking" pageType="Article" faqEntries={FAQS} />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/learn">Learn</Link> · Family Health Tracking
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Family Health Tracking: How to Track & Manage Family Health Records
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>By <strong className="text-slate-700">Chirag Koshti</strong>, Founder of Kynthai</span>
          <span>·</span>
          <span>Last updated: December 2, 2026</span>
          <span>·</span>
          <span>Reviewed for medical accuracy</span>
        </div>

        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          Tracking health information for an entire family — medications, appointments, lab results,
          and health metrics — is essential for coordinated care. Whether you're managing your own
          health, caring for aging parents, or tracking children's health, a systematic approach
          prevents errors and improves outcomes.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Why Family Health Tracking Matters</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Prevents medication errors and missed doses</li>
          <li>Enables coordinated care across multiple providers</li>
          <li>Provides emergency access to critical health information</li>
          <li>Reduces duplicate testing and procedures</li>
          <li>Improves chronic disease management</li>
          <li>Supports aging-in-place for elderly family members</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">What to Track for Each Family Member</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li><strong>Medications</strong> — All prescriptions, OTC drugs, vitamins, and supplements with dosages and schedules</li>
          <li><strong>Allergies</strong> — Drug allergies, food allergies, and environmental sensitivities</li>
          <li><strong>Medical conditions</strong> — Diagnosed conditions, chronic diseases, and health history</li>
          <li><strong>Appointments</strong> — Upcoming and past medical appointments with provider information</li>
          <li><strong>Lab results</strong> — Recent test results and trends over time</li>
          <li><strong>Emergency contacts</strong> — Primary care physician, specialists, pharmacy, and emergency contacts</li>
          <li><strong>Insurance information</strong> — Policy numbers and coverage details</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Best Family Health Tracking Tools</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          The best tools for family health tracking include:
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li><strong>Family medication apps</strong> — Apps like Kynthai that support multiple member profiles with medication tracking, reminders, and caregiver alerts</li>
          <li><strong>Health portals</strong> — Provider patient portals for accessing lab results and appointment history</li>
          <li><strong>Shared calendars</strong> — For tracking appointments and medication refills</li>
          <li><strong>Digital health records</strong> — Secure storage for medical documents and insurance information</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">How to Set Up Family Health Tracking</h2>
        <ol className="mt-4 list-decimal pl-6 space-y-2 text-slate-600">
          <li><strong>Choose a family health app</strong> — Select one that supports multiple members, medication tracking, and caregiver alerts (like Kynthai).</li>
          <li><strong>Create profiles for each family member</strong> — Add basic information, medical conditions, and allergies.</li>
          <li><strong>Add all medications</strong> — Enter prescriptions, OTC drugs, vitamins, and supplements with dosages and schedules.</li>
          <li><strong>Set up reminders</strong> — Configure smart medication reminders for each person.</li>
          <li><strong>Enable caregiver alerts</strong> — Ensure family members receive missed-dose notifications.</li>
          <li><strong>Share emergency information</strong> — Make medication lists and emergency contacts accessible to all caregivers.</li>
          <li><strong>Review regularly</strong> — Update information when medications change, new diagnoses occur, or appointments are scheduled.</li>
        </ol>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Family Health Dashboard</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          A family health dashboard provides a centralized view of all family members health status.
          Key features to look for:
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li><strong>Medication adherence overview</strong> — See which family members are on track with their medications</li>
          <li><strong>Upcoming appointments</strong> — Track medical appointments for all family members</li>
          <li><strong>Health alerts</strong> — Notifications for missed doses, drug interactions, or refill needs</li>
          <li><strong>Emergency access</strong> — Quick access to medication lists and emergency contacts</li>
        </ul>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Kynthai provides a family care hub that supports up to 4 member profiles with medication
          tracking, adherence monitoring, and caregiver dashboards.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">How Kynthai Helps Track Family Health</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Up to 4 member profiles in one account</li>
          <li>Individual medication lists and schedules per member</li>
          <li>Smart reminders with caregiver alerts</li>
          <li>Drug interaction checking across all medications</li>
          <li>Adherence tracking and weekly insights</li>
          <li>Prescription scanning for easy medication entry</li>
          <li>Family sharing and coordination tools</li>
          <li>Caregiver dashboard with real-time monitoring</li>
        </ul>

        <div className="mt-10 rounded-xl border border-emerald-200 bg-emerald-50 p-6">
          <h3 className="text-lg font-semibold text-emerald-900">Start tracking your family health today</h3>
          <p className="mt-2 text-emerald-700">
            Create a free Kynthai account and set up family health tracking in minutes.
          </p>
          <div className="mt-4 flex gap-3">
            <Link href="/register" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
              Get started free
            </Link>
            <Link href="/pricing" className="rounded-lg border border-emerald-600 px-4 py-2 text-sm font-medium text-emerald-600 hover:bg-emerald-100">
              View pricing
            </Link>
          </div>
        </div>

        <div className="mt-10 rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
          <p className="font-semibold text-slate-700">Sources &amp; References</p>
          <ul className="mt-2 list-disc pl-5 space-y-1">
            <li>CDC — <a href="https://www.cdc.gov/medicationsafety/index.html" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Medication Safety</a></li>
            <li>NIH — <a href="https://www.nia.nih.gov/health/medicines/medications-and-older-adults" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Medications and Older Adults</a></li>
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            <strong>Medical Disclaimer:</strong> This content is for informational purposes only and is not medical advice. Always consult a licensed healthcare provider before making changes to your medication routine. In an emergency, contact your local emergency services immediately.
          </p>
        </div>

        <p className="mt-10 text-sm text-slate-500">
          Related:{' '}
          <Link className="text-emerald-700 underline" href="/learn/family-health-management">Family Health Management</Link>
          {' '}·{' '}
          <Link className="text-emerald-700 underline" href="/learn/family-medication-management">Family Medication Management</Link>
          {' '}·{' '}
          <Link className="text-emerald-700 underline" href="/learn/caregiver-medication-management">Caregiver Medication Management</Link>
        </p>
      </main>
    </>
  )
}

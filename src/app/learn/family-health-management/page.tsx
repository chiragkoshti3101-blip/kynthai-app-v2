import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

const FAQS = [
  { q: 'What is family health management?', a: 'Family health management means coordinating medications, appointments, lab tests, and care across multiple family members using digital tools. It helps one person (often an adult child) manage health for the whole household.' },
  { q: 'How do I manage medications for my whole family?', a: 'Create a shared medication list for each family member, use a single app for reminders and tracking, assign a care coordinator, set up caregiver notifications, and review medications monthly.' },
  { q: 'What tools help with family health coordination?', a: 'Apps like Kynthai provide medication reminders with caregiver alerts, drug interaction checking, and family sharing (doctor consults and lab bookings are separate partner services, not built into the consumer app) — all in one privacy-first platform.' },
  { q: 'How do I share health information securely with family?', a: 'Use an app with privacy controls that let each family member decide what data is shared. Kynthai provides encrypted data storage, no ads, and granular sharing permissions.' },
]

export const metadata: Metadata = {
  title: 'Family Health Management — Coordinate Care, Medications & Appointments',
  description:
    'Learn how to manage family health effectively. Coordinate medications, appointments, lab tests, and care across family members using digital tools.',
  alternates: { canonical: 'https://kynthai.app/learn/family-health-management' },
  openGraph: {
    title: 'Family Health Management — Coordinate Care, Medications & Appointments',
    description:
      'Learn how to manage family health effectively. Coordinate medications, appointments, and care across family members.',
    url: 'https://kynthai.app/learn/family-health-management',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Family Health Management' }],
    type: 'article',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Family Health Management — Coordinate Care & Medications',
    description: 'Learn how to manage family health effectively.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

export default function FamilyHealthManagementPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/learn/family-health-management" pageType="Article" faqEntries={FAQS} />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/learn">Learn</Link> · Family Health Management
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Family Health Management: Coordinate Care, Medications &amp; Appointments
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>By <strong className="text-slate-700">Chirag Kosti</strong>, Founder of Kynthai</span>
          <span>·</span>
          <span>Last updated: December 19, 2026</span>
        </div>

        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          Managing health for a family — children, parents, and grandparents — is complex. Family health
          management means coordinating medications, appointments, lab tests, and care across multiple
          people, often from different locations. Digital tools can make this manageable.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">The Challenges of Family Health Management</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Multiple family members with different medications and schedules</li>
          <li>Caregivers living far from elderly parents</li>
          <li>Keeping track of doctor appointments and lab tests</li>
          <li>Sharing health information securely among family members</li>
          <li>Preventing missed doses and dangerous drug interactions</li>
          <li>Balancing privacy with the need for family visibility</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Key Components of Family Health Management</h2>
        <ol className="mt-4 list-decimal pl-6 space-y-2 text-slate-600">
          <li>
            <strong>Medication tracking</strong> — A shared medication list with reminders and adherence
            monitoring for each family member.
          </li>
          <li>
            <strong>Appointment coordination</strong> — Shared calendars for doctor visits, lab tests,
            and follow-ups.
          </li>
          <li>
            <strong>Lab test management</strong> — Track test orders, results, and follow-up actions
            across the family.
          </li>
          <li>
            <strong>Caregiver alerts</strong> — Notifications when a family member misses a dose or
            has an upcoming appointment.
          </li>
          <li>
            <strong>Doctor communication</strong> — Easy access to healthcare providers for consultations
            and questions.
          </li>
          <li>
            <strong>Privacy controls</strong> — Each family member controls what health data is shared
            and with whom.
          </li>
        </ol>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Best Practices for Family Health Coordination</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>
            <strong>Create a shared medication list</strong> — Include all prescriptions, OTC meds,
            vitamins, and supplements for each family member.
          </li>
          <li>
            <strong>Assign a care coordinator</strong> — One person (often an adult child) takes
            primary responsibility for tracking and follow-ups.
          </li>
          <li>
            <strong>Use a single app</strong> — Consolidate medications, appointments, and lab tests in
            one place rather than scattered across multiple tools.
          </li>
          <li>
            <strong>Set up caregiver notifications</strong> — Get alerts for missed doses, upcoming
            appointments, and lab results.
          </li>
          <li>
            <strong>Review regularly</strong> — Monthly check-ins to update medications, remove
            discontinued ones, and adjust schedules.
          </li>
          <li>
            <strong>Share with doctors</strong> — Bring adherence reports and medication lists to
            appointments for better care.
          </li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">How Kynthai Helps Families</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Kynthai is designed specifically for family health management:
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Medication reminders with caregiver alerts for every family member</li>
          <li>Drug interaction checking across all medications</li>
          <li>Doctor consults are a separate partner service, not built into the consumer app</li>
          <li>Lab bookings are a separate partner service, not built into the consumer app</li>
          <li>Family sharing with privacy controls</li>
          <li>Adherence history and reports</li>
          <li>Privacy-first — no ads, encrypted data, HIPAA-aware</li>
        </ul>

        <div className="mt-10 rounded-xl border border-emerald-200 bg-emerald-50 p-6">
          <h3 className="text-lg font-semibold text-emerald-900">Coordinate your family's health</h3>
          <p className="mt-2 text-emerald-700">
            Join the founding waitlist for priority US launch access for your whole family.
          </p>
          <div className="mt-4 flex gap-3">
            <Link
              href="/#founding-waitlist"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Join founding waitlist
            </Link>
            <Link
              href="/pricing"
              className="rounded-lg border border-emerald-600 px-4 py-2 text-sm font-medium text-emerald-600 hover:bg-emerald-100"
            >
              View pricing
            </Link>
          </div>
        </div>

        <div className="mt-10 rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
          <p className="font-semibold text-slate-700">Sources &amp; References</p>
          <ul className="mt-2 list-disc pl-5 space-y-1">
            <li>
              CDC — <a href="https://www.cdc.gov/familyhealth/index.html" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Family Health</a>
            </li>
            <li>
              National Institute on Aging — <a href="https://www.nia.nih.gov/health/caregiving" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Caregiving</a>
            </li>
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            <strong>Medical Disclaimer:</strong> This content is for informational purposes only and is not medical advice.
            Always consult a licensed healthcare provider before making changes to your medication routine.
            In an emergency, contact your local emergency services immediately.
          </p>
        </div>

        <p className="mt-10 text-sm text-slate-500">
          Related:{' '}
          <Link className="text-emerald-700 underline" href="/learn/medication-reminders">
            Medication Reminders
          </Link>{' '}
          ·{' '}
          <Link className="text-emerald-700 underline" href="/learn/drug-interactions">
            Drug Interactions
          </Link>{' '}
          ·{' '}
          <Link className="text-emerald-700 underline" href="/learn/best-medication-reminder-app">
            Best Medication Reminder App
          </Link>
        </p>
      </main>
    </>
  )
}

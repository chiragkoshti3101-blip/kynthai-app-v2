import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

const FAQS = [
  { q: 'How do I manage medications for my family?', a: 'Use a family medication management app like Kynthai that supports multiple member profiles, shared medication lists, caregiver alerts, and adherence tracking. Keep an updated medication list for each family member and use a single pharmacy when possible.' },
  { q: 'What is a family health dashboard?', a: 'A family health dashboard is a centralized view of all family members health information including medications, appointments, and adherence status. Apps like Kynthai provide this for up to 4 family members.' },
  { q: 'How do I track medications for multiple family members?', a: 'Use a medication management app that supports multiple profiles (like Kynthai), maintain separate medication lists for each person, set individual reminder schedules, and use caregiver alerts to monitor adherence remotely.' },
  { q: 'How do I organize family medications?', a: 'Organize family medications by: keeping an updated list for each member, using a single pharmacy, storing medications in a designated location, using pill organizers per person, and using a digital app for tracking and reminders.' },
  { q: 'What is the best app for family medication management?', a: 'The best app supports multiple member profiles, smart reminders, caregiver alerts, drug interaction checking, and family sharing. Kynthai offers all these features with a privacy-first approach.' },
  { q: 'Can I share medication schedules with family members?', a: 'Yes. Apps like Kynthai allow family sharing where caregivers can view medication schedules, receive missed-dose alerts, and coordinate care remotely.' },
]

export const metadata: Metadata = {
  title: 'Family Medication Management — Track, Organize & Coordinate Family Meds',
  description:
    'Learn how to manage medications for your entire family. Track multiple members, organize schedules, coordinate care, and use digital tools for family medication management.',
  alternates: { canonical: 'https://kynthai.app/learn/family-medication-management' },
  openGraph: {
    title: 'Family Medication Management — Track, Organize & Coordinate',
    description: 'How to manage medications for your entire family with digital tools and caregiver coordination.',
    url: 'https://kynthai.app/learn/family-medication-management',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Family Medication Management' }],
    type: 'article',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Family Medication Management',
    description: 'Track, organize, and coordinate medications for your entire family.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

export default function FamilyMedicationManagementPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/learn/family-medication-management" pageType="Article" faqEntries={FAQS} />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/learn">Learn</Link> · Family Medication Management
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Family Medication Management: Track, Organize & Coordinate Family Meds
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>By <strong className="text-slate-700">Chirag Kosti</strong>, Founder of Kynthai</span>
          <span>·</span>
          <span>Last updated: December 19, 2026</span>
        </div>

        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          Managing medications for multiple family members is complex and stressful. Between aging
          parents, children with chronic conditions, and your own prescriptions, keeping track of
          everyone medications, dosages, and schedules requires organization and the right tools.
          This guide covers how to manage family medications effectively.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Why Family Medication Management Matters</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          When one person manages medications for multiple family members, the risk of errors increases
          dramatically. Missed doses, double dosing, drug interactions between family members
          medications (when sharing information), and confusion about schedules are common challenges.
          A systematic approach reduces these risks.
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Reduces medication errors across family members</li>
          <li>Prevents missed doses for elderly parents or children</li>
          <li>Enables remote monitoring by caregivers</li>
          <li>Coordinates care between multiple family members and providers</li>
          <li>Provides a single source of truth for all medications</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">How to Organize Family Medications</h2>
        <ol className="mt-4 list-decimal pl-6 space-y-2 text-slate-600">
          <li><strong>Create individual medication lists</strong> — Maintain a separate list for each family member with drug names, dosages, times, and prescribing doctors.</li>
          <li><strong>Use a single pharmacy</strong> — This helps the pharmacist catch interactions across all family members medications.</li>
          <li><strong>Use a family medication app</strong> — Apps like Kynthai support multiple member profiles with individual medication lists and shared caregiver dashboards.</li>
          <li><strong>Set up individual pill organizers</strong> — Color-coded or labeled organizers for each person reduce confusion.</li>
          <li><strong>Establish a medication routine</strong> — Link medication times to daily habits (meals, bedtime) for consistency.</li>
          <li><strong>Review medications regularly</strong> — Schedule quarterly reviews with doctors to check for unnecessary medications (deprescribing).</li>
        </ol>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Family Health Dashboard</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          A family health dashboard provides a centralized view of all family members health status,
          including medication adherence, upcoming appointments, and health metrics. This is especially
          valuable for:
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Caregivers managing elderly parents remotely</li>
          <li>Parents tracking children chronic conditions</li>
          <li>Families coordinating care across multiple providers</li>
          <li>Long-distance caregivers who can't be physically present</li>
        </ul>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Kynthai provides a family care hub that supports up to 4 member profiles, giving caregivers
          a unified view of all family members medications, adherence, and health information.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Caregiver Medication Management</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Caregivers face unique challenges when managing medications for others:
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li><strong>Remote monitoring</strong> — Caregivers need visibility into whether medications were taken, especially when they can't be physically present.</li>
          <li><strong>Missed-dose alerts</strong> — Immediate notification when a dose is missed allows quick intervention.</li>
          <li><strong>Medication changes</strong> — Doctors may change prescriptions; caregivers need to update schedules promptly.</li>
          <li><strong>Multiple pharmacies</strong> — Coordinating refills across different pharmacies can be challenging.</li>
          <li><strong>Emergency preparedness</strong> — Having a complete, accessible medication list is critical in emergencies.</li>
        </ul>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Apps like Kynthai address these challenges with caregiver alerts, family sharing, remote
          adherence monitoring, and emergency medication list access.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">How to Track Medications for Family</h2>
        <ol className="mt-4 list-decimal pl-6 space-y-2 text-slate-600">
          <li><strong>Choose a family-friendly medication app</strong> — Look for multi-member support, caregiver alerts, and drug interaction checking.</li>
          <li><strong>Add all family members</strong> — Create profiles for each person with their medications, dosages, and schedules.</li>
          <li><strong>Set up reminders</strong> — Configure smart reminders for each medication with appropriate timing.</li>
          <li><strong>Enable caregiver alerts</strong> — Ensure caregivers receive notifications for missed doses.</li>
          <li><strong>Review adherence weekly</strong> — Check adherence reports to identify patterns and address issues.</li>
          <li><strong>Keep emergency information accessible</strong> — Ensure medication lists are available for emergencies.</li>
        </ol>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">How Kynthai Helps Families</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Kynthai is purpose-built for family medication management:
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Up to 4 member profiles in one account</li>
          <li>Individual medication lists and schedules per member</li>
          <li>Smart reminders with snooze and escalation</li>
          <li>Caregiver dashboard with missed-dose alerts</li>
          <li>Drug interaction checking across all medications</li>
          <li>Adherence tracking and weekly insights</li>
          <li>Prescription scanning for easy medication entry</li>
          <li>Family sharing and coordination tools</li>
        </ul>

        <div className="mt-10 rounded-xl border border-emerald-200 bg-emerald-50 p-6">
          <h3 className="text-lg font-semibold text-emerald-900">Manage your family medications in one place</h3>
          <p className="mt-2 text-emerald-700">
            Kynthai is preparing its US launch and sign-in is paused. Join the founding waitlist for priority access to family medication management at launch.
          </p>
          <div className="mt-4 flex gap-3">
            <Link href="/#founding-waitlist" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
              Join founding waitlist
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
            <li>WHO — <a href="https://www.who.int/news-room/fact-sheets/detail/adherence-to-long-term-therapies-evidence-for-action" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Adherence to Long-Term Therapies</a></li>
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
          <Link className="text-emerald-700 underline" href="/learn/medication-reminders">Medication Reminders</Link>
          {' '}·{' '}
          <Link className="text-emerald-700 underline" href="/learn/best-medication-reminder-app-for-elderly-parents">Medication Reminder App for Elderly Parents</Link>
        </p>
      </main>
    </>
  )
}

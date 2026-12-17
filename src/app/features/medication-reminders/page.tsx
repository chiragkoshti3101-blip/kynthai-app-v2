import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

import { FAMILY_MONTHLY_LABEL, FAMILY_YEARLY_LABEL, PLUS_MONTHLY_LABEL, PLUS_YEARLY_LABEL } from '@/lib/currency';
export const metadata: Metadata = {
  title: 'Medication Reminders — How Kynthai Helps You Never Miss a Dose',
  description:
    'Kynthai medication reminders: schedule doses, get smart alerts, track adherence, and escalate missed doses to caregivers. Free to start.',
  alternates: { canonical: 'https://kynthai.app/features/medication-reminders' },
  openGraph: {
    title: 'Kynthai Medication Reminders',
    description: 'Smart medication reminders with caregiver alerts and adherence tracking.',
    url: 'https://kynthai.app/features/medication-reminders',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai medication reminders' }],
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kynthai Medication Reminders',
    description: 'Smart medication reminders with caregiver alerts and adherence tracking.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

const STATUS = [
  { feature: 'Scheduled dose reminders', status: 'Live', note: 'In the open web app' },
  { feature: 'Full-screen Taken/Skip prompt (web)', status: 'Live', note: 'When the app is open in browser' },
  { feature: 'OS-level closed-app alerts', status: 'Unavailable on web', note: 'Native Android build required. Check /download for availability.' },
  { feature: 'Caretaker escalation on missed dose', status: 'Live', note: 'Family Pro plan' },
  { feature: 'Adherence streaks & weekly summary', status: 'Live', note: 'All plans' },
  { feature: 'Snooze & reschedule', status: 'Live', note: 'All plans' },
  { feature: 'iOS closed-app push (APNs)', status: 'Not yet available', note: 'Use Safari Add to Home Screen for now' },
] as const

export default function MedicationRemindersPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/features/medication-reminders" />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/features">Features</Link> · Medication Reminders
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Medication Reminders</h1>
        <p className="mt-4 text-lg text-slate-600">
          Never miss a dose. Kynthai schedules your medications, sends smart alerts, tracks adherence,
          and escalates missed doses to caregivers — all in one account.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">How it works</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-slate-700">
          <li>Add a medication with name, dose, and schedule (daily, weekly, custom, or as-needed).</li>
          <li>Kynthai creates reminder events for each scheduled dose.</li>
          <li>When a dose is due, you receive a notification in the open browser with a Taken/Skip prompt.</li>
          <li>Mark the dose as Taken or Skipped. Adherence is tracked automatically.</li>
          <li>A dose still unconfirmed after the escalation window can trigger a caretaker alert. Check with the person before assuming they missed a dose. Delivery depends on device settings and connectivity.</li>
          <li>Weekly adherence summaries are generated and can be shared with clinicians.</li>
        </ol>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Feature status</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left">
                <th className="py-2 pr-4 font-semibold text-slate-900">Capability</th>
                <th className="py-2 pr-4 font-semibold text-slate-900">Status</th>
                <th className="py-2 font-semibold text-slate-900">Notes</th>
              </tr>
            </thead>
            <tbody>
              {STATUS.map((s) => (
                <tr key={s.feature} className="border-b border-slate-100">
                  <td className="py-2 pr-4 text-slate-700">{s.feature}</td>
                  <td className="py-2 pr-4 font-medium text-emerald-700">{s.status}</td>
                  <td className="py-2 text-slate-500">{s.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Plans & limits</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-slate-700">
          <li><strong>Free:</strong> Up to 10 medications, 1 member profile, smart reminders, adherence tracking.</li>
          <li><strong>Plus ({PLUS_MONTHLY_LABEL}/mo or {PLUS_YEARLY_LABEL}/yr):</strong> Unlimited medications, 1 member profile, AI chat fair use (300/month), missed-dose alerts to 1 caregiver, drug interaction checks, weekly AI insights.</li>
          <li><strong>Family Pro ({FAMILY_MONTHLY_LABEL}/mo or {FAMILY_YEARLY_LABEL}/yr):</strong> Everything in Plus for up to 4 members, caretaker dashboard, missed-dose escalation, family adherence leaderboard.</li>
        </ul>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Privacy & security</h2>
        <p className="mt-4 leading-relaxed text-slate-600">
          Medication data is treated as sensitive consumer health data. It is encrypted in transit (TLS)
          and sensitive fields are encrypted at rest (AES-256-GCM). Medication data is never sold or
          shared for advertising; AI features you use may send relevant context to a configured AI
          provider (see the privacy policy). You can export or delete your medication data at any time.
        </p>
        <p className="mt-3 leading-relaxed text-slate-600">
          <strong>Not a medical device:</strong> Kynthai reminders are organizational tools. They do not
          diagnose, treat, or replace professional medical advice. Always follow your prescriber's instructions.
        </p>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/login" className="inline-flex min-h-11 items-center rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">
            Get started free
          </Link>
          <Link href="/pricing" className="rounded-full border border-emerald-200 px-5 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
            View pricing
          </Link>
        </div>
      </main>
    </>
  )
}

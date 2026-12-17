import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

import { FAMILY_MONTHLY_LABEL, FAMILY_YEARLY_LABEL, PLUS_MONTHLY_LABEL, PLUS_YEARLY_LABEL } from '@/lib/currency';
export const metadata: Metadata = {
  title: 'Caregiver Alerts — Keep Family in the Loop on Missed Doses',
  description:
    'Kynthai caregiver alerts: escalate missed doses, share adherence data, and coordinate care across family members. Included on every plan.',
  alternates: { canonical: 'https://kynthai.app/features/caregiver-alerts' },
  openGraph: {
    title: 'Kynthai Caregiver Alerts',
    description: 'Missed-dose escalation and family care coordination.',
    url: 'https://kynthai.app/features/caregiver-alerts',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai caregiver alerts' }],
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kynthai Caregiver Alerts',
    description: 'Missed-dose escalation and family care coordination.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

const STATUS = [
  { feature: 'Missed-dose escalation alerts', status: 'Live', note: 'Every plan: 1 caregiver on Free/Plus, unlimited on Family Pro' },
  { feature: 'Caretaker dashboard', status: 'Live', note: 'Family Pro plan' },
  { feature: 'Family adherence leaderboard', status: 'Live', note: 'Family Pro plan' },
  { feature: 'SOS emergency alerts', status: 'Live', note: 'Family Pro plan' },
  { feature: 'Shared lab reports with doctors', status: 'Live', note: 'Family Pro plan' },
  { feature: 'Role-based caretaker access', status: 'Live', note: 'All plans with family profiles' },
  { feature: 'Push notifications to caretakers (closed app)', status: 'Unavailable on web', note: 'Native Android build required. Check /download for availability.' },
] as const

export default function CaregiverAlertsPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/features/caregiver-alerts" />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/features">Features</Link> · Caregiver Alerts
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Caregiver Alerts</h1>
        <p className="mt-4 text-lg text-slate-600">
          Keep family in the loop. When a dose is missed, caretakers are alerted automatically.
          Coordinate care across up to 4 family members from one dashboard.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">How it works</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-slate-700">
          <li>Create up to 4 family member profiles under one account.</li>
          <li>Assign a caretaker role to family members who should receive alerts.</li>
          <li>A dose still unconfirmed after the escalation window can trigger a caretaker alert. Check with the person before assuming they missed a dose. Delivery depends on device settings and connectivity.</li>
          <li>Caretakers can view adherence history, upcoming doses, and missed-dose trends on the dashboard.</li>
          <li>SOS emergency alerts can be triggered manually to notify all linked caretakers and doctors.</li>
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
          <li><strong>Free:</strong> 1 member profile. No caretaker escalation.</li>
          <li><strong>Plus ({PLUS_MONTHLY_LABEL}/mo or {PLUS_YEARLY_LABEL}/yr):</strong> 1 member profile. No caretaker escalation. AI features unlimited.</li>
          <li><strong>Family Pro ({FAMILY_MONTHLY_LABEL}/mo or {FAMILY_YEARLY_LABEL}/yr):</strong> Up to 4 member profiles, caretaker dashboard, missed-dose escalation, SOS alerts, family adherence leaderboard.</li>
        </ul>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Privacy & security</h2>
        <p className="mt-4 leading-relaxed text-slate-600">
          Caregiver access is role-based. Caretakers see only the data necessary for care coordination
          (adherence, missed doses, upcoming medications). Health data is encrypted in transit (TLS)
          and at rest (AES-256-GCM). You can revoke caretaker access at any time from your account settings.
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

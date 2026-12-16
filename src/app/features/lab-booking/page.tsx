import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

import { FAMILY_MONTHLY_LABEL, FAMILY_YEARLY_LABEL, PLUS_MONTHLY_LABEL, PLUS_YEARLY_LABEL } from '@/lib/currency';
export const metadata: Metadata = {
  title: 'Lab Test Booking — At-Home Sample Collection',
  description:
    'Kynthai lab booking: schedule diagnostic tests, track results, and share reports with doctors. Where partner labs operate.',
  alternates: { canonical: 'https://kynthai.app/features/lab-booking' },
  openGraph: {
    title: 'Kynthai Lab Test Booking',
    description: 'Diagnostic test booking with at-home sample collection.',
    url: 'https://kynthai.app/features/lab-booking',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai lab booking' }],
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kynthai Lab Test Booking',
    description: 'Diagnostic test booking with at-home sample collection.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

const STATUS = [
  { feature: 'Lab test browsing & booking', status: 'Live', note: 'Where partner labs operate' },
  { feature: 'At-home sample collection scheduling', status: 'Live', note: 'Depends on partner lab availability' },
  { feature: 'Lab result tracking & notifications', status: 'Live', note: 'All plans' },
  { feature: 'Shared lab reports with doctors', status: 'Live', note: 'Family Pro plan' },
  { feature: 'Lab bookings available in all countries', status: 'Not available', note: 'Depends on local partner availability' },
] as const

export default function LabBookingPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/features/lab-booking" />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/features">Features</Link> · Lab Booking
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Lab Test Booking</h1>
        <p className="mt-4 text-lg text-slate-600">
          Schedule diagnostic tests, track results, and share reports with your doctor — all through
          Kynthai. At-home sample collection available where partner labs operate.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">How it works</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-slate-700">
          <li>Browse available lab tests by category or search.</li>
          <li>Select a test and choose a preferred date/time for sample collection.</li>
          <li>A phlebotomist visits your home (where available) or you visit a partner lab.</li>
          <li>Results are uploaded to your Kynthai account when ready.</li>
          <li>You receive a notification. Share results with your doctor on Family Pro.</li>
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
          <li><strong>Free:</strong> View lab results. Booking requires partner availability.</li>
          <li><strong>Plus ({PLUS_MONTHLY_LABEL}/mo or {PLUS_YEARLY_LABEL}/yr):</strong> Book lab tests. Lab fees charged separately.</li>
          <li><strong>Family Pro ({FAMILY_MONTHLY_LABEL}/mo or {FAMILY_YEARLY_LABEL}/yr):</strong> Everything in Plus. Shared lab reports with doctors.</li>
        </ul>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Privacy & security</h2>
        <p className="mt-4 leading-relaxed text-slate-600">
          Lab results are encrypted at rest (AES-256-GCM) and transmitted over TLS 1.3.
          Results are shared with doctors only with your explicit consent. Kynthai is not a
          HIPAA-covered entity — see our{' '}
          <Link href="/privacy" className="text-emerald-700 underline">Privacy Policy</Link>.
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

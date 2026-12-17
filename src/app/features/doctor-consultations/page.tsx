import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

import { FAMILY_MONTHLY_LABEL, FAMILY_YEARLY_LABEL, PLUS_MONTHLY_LABEL, PLUS_YEARLY_LABEL } from '@/lib/currency';
export const metadata: Metadata = {
  title: 'Doctor Consultations — Video Visits with Licensed Doctors',
  description:
    'Kynthai doctor consultations: book video visits with verified doctors, share adherence data, and get digital prescriptions. Where available.',
  alternates: { canonical: 'https://kynthai.app/features/doctor-consultations' },
  openGraph: {
    title: 'Kynthai Doctor Consultations',
    description: 'Video consultations with verified, licensed doctors.',
    url: 'https://kynthai.app/features/doctor-consultations',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai doctor consultations' }],
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kynthai Doctor Consultations',
    description: 'Video consultations with verified, licensed doctors.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

const STATUS = [
  { feature: 'Doctor search & profile browsing', status: 'Live', note: 'Where doctors are registered' },
  { feature: 'Video consultation booking', status: 'Live', note: 'Depends on doctor availability & licensing' },
  { feature: 'Digital prescriptions with invite links', status: 'Live', note: 'Doctor-issued' },
  { feature: 'Auto-create medications from prescriptions', status: 'Live', note: 'Doctor-issued' },
  { feature: 'Patient adherence tracking for doctors', status: 'Live', note: 'Doctor dashboard' },
  { feature: 'Doctor verification badge', status: 'Live', note: 'Credentials reviewed by Kynthai team' },
  { feature: 'Consultations available in all countries', status: 'Not available', note: 'Depends on local doctor licensing & partner availability' },
] as const

export default function DoctorConsultationsPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/features/doctor-consultations" />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/features">Features</Link> · Doctor Consultations
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Doctor Consultations</h1>
        <p className="mt-4 text-lg text-slate-600">
          Book video consultations with verified, licensed doctors. Share your medication adherence
          data, receive digital prescriptions, and get follow-up reminders — all through Kynthai.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">How it works</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-slate-700">
          <li>Browse verified doctor profiles by specialty and availability.</li>
          <li>Book a time slot and complete payment (consultation fees set by the doctor).</li>
          <li>Join a video consultation at the scheduled time.</li>
          <li>The doctor can view your medication adherence summary (with your consent).</li>
          <li>Receive a digital prescription with invite links to auto-add medications to your list.</li>
          <li>Kynthai sends follow-up reminders based on the doctor's care plan.</li>
        </ol>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Doctor verification</h2>
        <p className="mt-4 leading-relaxed text-slate-600">
          When doctor listing is available, our team reviews credentials before granting platform access.
          A platform badge means our review was completed. Doctors remain responsible for their own licenses
          with state boards. Kynthai is a technology platform — not a healthcare provider — and does not
          direct clinical decisions.
        </p>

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
          <li><strong>Free:</strong> Browse doctors. Booking requires a paid plan or direct payment.</li>
          <li><strong>Plus ({PLUS_MONTHLY_LABEL}/mo or {PLUS_YEARLY_LABEL}/yr):</strong> Book consultations. Doctor fees charged separately.</li>
          <li><strong>Family Pro ({FAMILY_MONTHLY_LABEL}/mo or {FAMILY_YEARLY_LABEL}/yr):</strong> Everything in Plus. Shared lab reports with doctors.</li>
        </ul>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Privacy & security</h2>
        <p className="mt-4 leading-relaxed text-slate-600">
          Consultation data (video, messages, prescriptions) is encrypted in transit (TLS 1.3).
          Doctors receive only the data necessary for the consultation. You control what adherence
          data is shared. Kynthai is not a HIPAA-covered entity — see our{' '}
          <Link href="/privacy" className="text-emerald-700 underline">Privacy Policy</Link>.
        </p>
        <p className="mt-3 leading-relaxed text-slate-600">
          <strong>Not a medical device:</strong> Kynthai facilitates connections between patients and
          independent doctors. It does not provide medical advice. See our{' '}
          <Link href="/medical-disclaimer" className="text-emerald-700 underline">Medical Disclaimer</Link>.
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

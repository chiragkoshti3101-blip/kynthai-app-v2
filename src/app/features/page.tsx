import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

export const metadata: Metadata = {
  title: 'Features',
  description:
    'Medication reminders, family care, doctor consults, lab bookings, and clinical notifications in one health app.',
  alternates: { canonical: 'https://kynthai.app/features' },
  openGraph: {
    title: 'Kynthai Features — Medication Reminders, Family Care & More',
    description:
      'Medication reminders, family care, doctor consults, lab bookings, and clinical notifications in one health app.',
    url: 'https://kynthai.app/features',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai features' }],
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kynthai Features — Medication Reminders, Family Care & More',
    description:
      'Medication reminders, family care, doctor consults, lab bookings, and clinical notifications in one health app.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

const FEATURES = [
  {
    title: 'Medication reminders',
    body: 'Schedule doses, full-screen Taken/Skip when the app is open, and system alerts when enabled on the device.',
    href: '/features/medication-reminders',
  },
  {
    title: 'Caregiver alerts',
    body: 'Manage family members and escalate missed doses so caretakers stay in the loop.',
    href: '/features/caregiver-alerts',
  },
  {
    title: 'Prescription scanning',
    body: 'Photograph a prescription label and AI extracts medication names, doses, and schedules.',
    href: '/features/prescription-scanning',
  },
  {
    title: 'Drug interaction checker',
    body: 'Flags potential interactions between medications, supplements, and food before a dose is taken.',
    href: '/features/drug-interactions',
  },
  {
    title: 'Doctor consultations',
    body: 'Consult requests with accept/decline style notifications, video visits, and digital prescriptions.',
    href: '/features/doctor-consultations',
  },
  {
    title: 'Lab test booking',
    body: 'Bookings and status updates for diagnostic partners and patients, with at-home sample collection.',
    href: '/features/lab-booking',
  },
  {
    title: 'Use Kynthai on your phone',
    body: 'Use your browser or check the install guide for Android availability.',
    href: '/download',
  },
]

export default function FeaturesPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/features" />
      <main id="main-content" className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
      <p className="text-sm font-medium text-emerald-600">
        <Link href="/">Kynthai</Link> · Features
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Features</h1>
      <p className="mt-4 text-lg text-slate-600">
        Built for patients, families, doctors, and labs — without clutter.
      </p>
      <div className="mt-10 space-y-6">
        {FEATURES.map((f) => (
          <section key={f.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">
              {/* ACCESSIBILITY (WCAG 2.5.8): these measure 21px tall as plain
                  inline links. -my-1.5 keeps the visual rhythm unchanged while
                  the hit area reaches the 44px the rest of the app uses. */}
              <Link href={f.href} className="inline-flex min-h-11 items-center py-1.5 -my-1.5 hover:text-emerald-700">{f.title}</Link>
            </h2>
            <p className="mt-2 text-slate-600">{f.body}</p>
            <Link href={f.href} className="mt-1 inline-flex min-h-11 items-center py-1.5 -my-1.5 text-sm text-emerald-700 underline">
              Learn more →
            </Link>
          </section>
        ))}
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Get started
        </Link>
        <Link href="/pricing" className="inline-flex min-h-11 items-center rounded-full px-5 py-2.5 text-sm font-medium text-slate-600">
          Pricing
        </Link>
      </div>
    </main>
    </>
  )
}

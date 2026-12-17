import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

export const metadata: Metadata = {
  title: 'Features',
  description:
    'Medication reminders and caregiver coordination for families. Separate partner services for doctors and labs.',
  alternates: { canonical: 'https://kynthai.app/features' },
  openGraph: {
    title: 'Kynthai Features — Medication Reminders & Caregiver Coordination',
    description:
      'Medication reminders and caregiver coordination for families. Separate partner services for doctors and labs.',
    url: 'https://kynthai.app/features',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai features' }],
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kynthai Features — Medication Reminders & Caregiver Coordination',
    description:
      'Medication reminders and caregiver coordination for families. Separate partner services for doctors and labs.',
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
    title: 'Prescription scanning (AI-assisted)',
    body: 'Photograph a prescription label and AI can suggest medication names, doses and schedules. You review every field before saving. AI extraction is not always accurate.',
    href: '/features/prescription-scanning',
  },
  {
    title: 'Interaction screening (informational)',
    body: 'Flags some known interactions between medications, supplements and food. It can miss risks and is not medical advice.',
    href: '/features/drug-interactions',
  },
  {
    title: 'Use Kynthai in your browser',
    body: 'Kynthai is a web app — open kynthai.app in a browser. An optional Android APK may be available on the download page for on-device dose alarms. There is no iOS app and no App Store or Google Play listing yet.',
    href: '/download',
  }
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
        Medication reminders and caregiver coordination for families caring for aging parents.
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
      <div className="mt-10 rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <h2 className="text-lg font-semibold text-slate-900">Separate offerings for doctors and labs</h2>
        <p className="mt-2 text-sm text-slate-600">
          Doctor consultations and lab bookings are separate partner services. They are not part of
          consumer plans and are available only where local partners operate.
        </p>
        <div className="mt-3 flex flex-wrap gap-4 text-sm">
          <Link href="/features/doctor-consultations" className="text-emerald-700 underline">Doctor consultations</Link>
          <Link href="/features/lab-booking" className="text-emerald-700 underline">Lab test booking</Link>
          <Link href="/pricing#doctors-labs" className="text-emerald-700 underline">Partner plans</Link>
        </div>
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

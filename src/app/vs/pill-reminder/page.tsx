import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

import { PLUS_MONTHLY_LABEL, FAMILY_MONTHLY_LABEL } from '@/lib/currency';
export const metadata: Metadata = {
  title: 'Kynthai vs Pill Reminder — Medication App Comparison',
  description:
    'Compare Kynthai and Pill Reminder for medication management. Features, family support, drug interaction checking, and which app fits your needs.',
  alternates: { canonical: 'https://kynthai.app/vs/pill-reminder' },
  openGraph: {
    title: 'Kynthai vs Pill Reminder',
    description: 'Detailed comparison of Kynthai and Pill Reminder medication management apps.',
    url: 'https://kynthai.app/vs/pill-reminder',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai vs Pill Reminder' }],
    type: 'article',
    locale: 'en_US',
  },
  robots: { index: true, follow: true },
}

const FAQS = [
  { q: 'Is Kynthai better than Pill Reminder?', a: 'Kynthai offers family multi-member support (up to 4 profiles), drug interaction checking, doctor consultations, and lab bookings — features Pill Reminder does not have. Pill Reminder focuses on simple individual medication tracking.' },
  { q: 'Does Pill Reminder support families?', a: 'Pill Reminder is designed for individual use. Kynthai was built from day one for multi-member households with shared dashboards and caregiver alerts.' },
  { q: 'Is Kynthai free?', a: 'Yes. Kynthai offers a free tier with 1 member, up to 10 medications, and all reminders. Pill Reminder is also free with optional premium features.' },
  { q: 'Which app has drug interaction checking?', a: 'Kynthai includes built-in AI drug interaction checking. Pill Reminder does not offer drug interaction checking.' },
]

export default function VsPillReminderPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/vs/pill-reminder" pageType="Article" faqEntries={FAQS} />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · Compare · Pill Reminder
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Kynthai vs Pill Reminder
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>By <strong className="text-slate-700">Chirag Koshti</strong>, Founder of Kynthai</span>
          <span>·</span>
          <span>Last updated: December 2, 2026</span>
        </div>

        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          Both Kynthai and Pill Reminder help with medication management, but they serve different needs.
          Pill Reminder focuses on simple individual medication tracking, while Kynthai is built for families
          managing health across multiple members.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Feature Comparison</h2>
        <table className="mt-4 w-full border-collapse text-sm text-slate-600">
          <thead>
            <tr className="border-b border-slate-300">
              <th className="py-2 text-left font-semibold text-slate-800">Feature</th>
              <th className="py-2 text-left font-semibold text-slate-800">Kynthai</th>
              <th className="py-2 text-left font-semibold text-slate-800">Pill Reminder</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-slate-200"><td className="py-2">Multi-member family profiles</td><td className="py-2">✅ Up to 4</td><td className="py-2">❌ No</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Drug interaction checking</td><td className="py-2">✅ AI-powered</td><td className="py-2">❌ No</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Caregiver alerts</td><td className="py-2">✅ Real-time</td><td className="py-2">❌ No</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Doctor consultations</td><td className="py-2">✅ Video</td><td className="py-2">❌ No</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Lab test booking</td><td className="py-2">✅ Yes</td><td className="py-2">❌ No</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Prescription scanning</td><td className="py-2">✅ Vision AI</td><td className="py-2">❌ No</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Pill identification</td><td className="py-2">✅ Camera</td><td className="py-2">❌ No</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Missed-dose escalation</td><td className="py-2">✅ Yes</td><td className="py-2">❌ No</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Health insights/reports</td><td className="py-2">✅ Weekly AI</td><td className="py-2">⚠️ Basic</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Free tier</td><td className="py-2">✅ 10 meds</td><td className="py-2">✅ Yes</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Paid plans</td><td className="py-2">{PLUS_MONTHLY_LABEL}–{FAMILY_MONTHLY_LABEL}/mo</td><td className="py-2">Free (premium optional)</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Privacy (no ads)</td><td className="py-2">✅ Yes</td><td className="py-2">✅ Yes</td></tr>
          </tbody>
        </table>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Who Should Choose Kynthai?</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Families managing medications for multiple members</li>
          <li>Caregivers monitoring elderly parents remotely</li>
          <li>Users who want drug interaction checking</li>
          <li>Those who need doctor consultations and lab bookings</li>
          <li>Privacy-conscious users who don't want ads</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Who Should Choose Pill Reminder?</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Individuals managing their own medications</li>
          <li>Users who want a simple, focused reminder app</li>
          <li>Those who don't need family coordination features</li>
          <li>Users who prefer a minimal interface</li>
        </ul>

        <div className="mt-10 rounded-xl border border-emerald-200 bg-emerald-50 p-6">
          <h3 className="text-lg font-semibold text-emerald-900">Try Kynthai Free</h3>
          <p className="mt-2 text-emerald-700">Start managing your family's medications today. No credit card required.</p>
          <div className="mt-4">
            <Link href="/register" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
              Get started free
            </Link>
          </div>
        </div>

        <p className="mt-10 text-sm text-slate-500">
          Related:{' '}
          <Link className="text-emerald-700 underline" href="/vs/medisafe">Kynthai vs Medisafe</Link>
          {' · '}
          <Link className="text-emerald-700 underline" href="/vs/mytherapy">Kynthai vs MyTherapy</Link>
          {' · '}
          <Link className="text-emerald-700 underline" href="/learn/best-medication-reminder-app">Best Medication Reminder App</Link>
        </p>
      </main>
    </>
  )
}

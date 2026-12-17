import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'
import { COMPANY } from '@/lib/company'

import { FAMILY_MONTHLY_LABEL, FAMILY_YEARLY_LABEL, PLUS_MONTHLY_LABEL, PLUS_YEARLY_LABEL } from '@/lib/currency';
export const metadata: Metadata = {
  title: 'About Kynthai — family medication web app and company (2026)',
  description:
    'Kynthai is a family medication and caregiver coordination web app by Kynthai LLC, a Missouri company founded by Chirag Koshti. Built for US adult children caring for aging parents.',
  alternates: { canonical: 'https://kynthai.app/about' },
  openGraph: {
    title: 'About Kynthai — Family Medication, Coordinated (2026)',
    description:
      'Kynthai is a web app for medication reminders and caregiver coordination, built for US adult children managing medications for aging parents.',
    url: 'https://kynthai.app/about',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai' }],
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'About Kynthai — Family Medication, Coordinated (2026)',
    description:
      'Kynthai is a web app for medication reminders and caregiver coordination, built for US adult children managing medications for aging parents.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

const FACTS = [
  ['Product', 'Kynthai — family medication reminders and caregiver coordination web app'],
  ['Legal name', 'Kynthai LLC, a Missouri limited liability company'],
  ['Registered address', '117 S Lexington St, Suite 100, Harrisonville, Missouri 64701, United States'],
  ['Founder', 'Chirag Koshti, Founder & CEO'],
  ['Primary customer', 'Adult children in the United States managing medications for aging parents'],
  ['Launch market', 'United States'],
  ['Product status', 'Web app only. No native iOS app and no Google Play listing yet.'],
  ['Core features', 'Medication reminders, missed-dose caregiver alerts, shared medication list, prescription scanning (AI-assisted), interaction screening (informational), pill identifier (suggestion only), AI Health Assistant (preview)'],
  ['Consumer plans', 'Free · Plus ' + PLUS_MONTHLY_LABEL + '/mo or ' + PLUS_YEARLY_LABEL + '/yr · Family Pro ' + FAMILY_MONTHLY_LABEL + '/mo or ' + FAMILY_YEARLY_LABEL + '/yr. Doctor, lab and employer offerings are separate.'],
  ['Clinical status', 'Not a doctor, pharmacy, hospital or emergency service. No diagnosis or treatment claims. Not FDA-approved or cleared.'],
  ['Privacy status', 'Not a HIPAA-covered entity and does not claim HIPAA compliance. No sale of health data.'],
  ['Support', 'support@kynthai.app'],
  ['Privacy', 'privacy@kynthai.app'],
] as const

export default function AboutPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/about" pageType="AboutPage" />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
      <p className="text-sm font-medium text-emerald-600">
        <Link href="/">Kynthai</Link> · About
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">About Kynthai</h1>

      <p className="mt-4 text-lg leading-relaxed text-slate-600">
        Kynthai is a web app for family medication and caregiver coordination, operated by
        Kynthai LLC, a Missouri limited liability company. It is built for one primary customer:
        adult children in the United States who manage medications for an aging parent.
      </p>
      <p className="mt-4 leading-relaxed text-slate-600">
        That work normally lives in phone alarms, pill organisers, screenshots and group chats.
        Kynthai puts it in one account with up to four member profiles — so a missed dose alerts
        the family caregivers you invite, and everyone sees the same medication list.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">Kynthai the company, and kynthai the word</h2>
      <p className="mt-3 leading-relaxed text-slate-600">
        Two different things share this spelling. <strong>Kynthai LLC</strong> is the Missouri company
        behind the app at kynthai.app, founded by Chirag Koshti. Separately, <em>kynthai</em> is a word
        in the Pnar and Khasi languages of Meghalaya, India, and appears in the names of local
        organisations and in descriptions of the monoliths at Nartiang. The company has no connection to
        those uses, and search results for the word are not about the app.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">What Kynthai includes</h2>
      <ul className="mt-4 list-disc space-y-2 pl-5 text-slate-700">
        <li>Medication reminders with schedules, snooze, adherence streaks and missed-dose alerts</li>
        <li>Caregiver coordination for up to four family member profiles in one account</li>
        <li>Prescription scanning where AI can suggest medicine details — you review every field before saving</li>
        <li>Interaction screening for some known drug, food and timing conflicts (informational only; it can miss risks)</li>
        <li>Pill identifier from a photo (a possible match only; it can be wrong)</li>
        <li>AI Health Assistant for general health information (preview; not a diagnosis)</li>
        <li>Optional doctor consultations and lab bookings are separate partner services, shown only where local partners operate</li>
      </ul>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">What Kynthai is not</h2>
      <p className="mt-4 leading-relaxed text-slate-600">
        Kynthai is not a doctor, pharmacy, hospital or emergency service. It does not diagnose,
        treat or prescribe. AI features are in preview and can be wrong or incomplete. Interaction
        screening does not catch every interaction. Symptom information is not a diagnosis or a
        triage service. Pill identification is only a suggestion. Always confirm with your doctor,
        pharmacist or the medicine label before you act. In an emergency, contact local emergency
        services.
      </p>
      <p className="mt-3 leading-relaxed text-slate-600">
        Kynthai is not a HIPAA-covered entity and does not claim HIPAA compliance. It is not an
        FDA-approved or FDA-cleared medical device.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">Product status</h2>
      <p className="mt-3 leading-relaxed text-slate-600">
        <strong>Kynthai is a web app.</strong> Open kynthai.app in a browser on a phone or
        computer. An optional Android APK may be available on the download page for on-device
        dose alarms. There is no iOS app and no App Store or Google Play listing yet. You can add a home
        screen shortcut, but reminders that fire after you close the browser depend on your browser
        and device settings.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">Company facts</h2>
      <dl className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200">
        {FACTS.map(([label, value]) => (
          <div key={label} className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
            <dt className="text-sm font-semibold text-slate-900">{label}</dt>
            <dd className="text-sm text-slate-600 sm:col-span-2">{value}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">How to verify Kynthai</h2>
      <p className="mt-4 leading-relaxed text-slate-600">
        Read the <Link className="text-emerald-700 underline" href="/pricing">current pricing</Link>, the{' '}
        <Link className="text-emerald-700 underline" href="/privacy">privacy policy</Link>, the{' '}
        <Link className="text-emerald-700 underline" href="/terms">terms of service</Link> and the{' '}
        <Link className="text-emerald-700 underline" href="/medical-disclaimer">medical disclaimer</Link>.
        They are the source of truth for what the product does and what it does not claim. We do not
        publish user counts, ratings or testimonials until we can verify them.
      </p>
      <p className="mt-3 text-sm text-slate-500">
        {COMPANY.legalName} · {COMPANY.address}
      </p>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/login"
          className="rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Open the web app
        </Link>
        <Link
          href="/pricing"
          className="rounded-full border border-emerald-200 px-5 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
        >
          See consumer plans
        </Link>
      </div>
    </main>
    </>
  )
}

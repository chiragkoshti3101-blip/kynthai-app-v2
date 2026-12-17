import type { Metadata } from 'next'
export const metadata: Metadata = {
  title: 'Compare Kynthai with medication reminder apps',
  description: 'Honest, dated comparisons of Kynthai with Medisafe, EveryDose, Caring Village, Apple Health Medications, MyTherapy and Pill Reminder.',
  alternates: { canonical: 'https://kynthai.app/compare' },
  openGraph: {
    title: 'Compare Kynthai with medication reminder apps',
    description: 'Honest, dated comparisons of Kynthai with Medisafe, EveryDose, Caring Village, Apple Health Medications, MyTherapy and Pill Reminder.',
    url: 'https://kynthai.app/compare',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Compare Kynthai with medication reminder apps' }],
    type: 'website',
    locale: 'en_US',
  },
  robots: { index: true, follow: true },
}

import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

const COMPARISONS = [
  { href: '/vs/medisafe', title: 'Kynthai vs Medisafe', desc: 'Native apps and Medfriend alerts versus a shared family medication plan for up to four profiles.' },
  { href: '/vs/everydose', title: 'Kynthai vs EveryDose', desc: 'Weekly or monthly progress-report emails versus missed-dose caregiver alerts and a shared family dashboard.' },
  { href: '/vs/caring-village', title: 'Kynthai vs Caring Village', desc: 'Broad family care coordination — calendar, tasks and documents — versus a medication-first shared plan.' },
  { href: '/vs/apple-health-medications', title: 'Kynthai vs Apple Health Medications', desc: 'Free built-in iPhone reminders versus cross-device family coordination and caregiver alerts.' },
  { href: '/vs/mytherapy', title: 'Kynthai vs MyTherapy', desc: 'A strong free reminder and health diary versus family caregiver coordination.' },
  { href: '/vs/pill-reminder', title: 'Kynthai vs Pill Reminder', desc: 'Simple individual tracking versus multi-member family medication management.' },
]

export default function ComparePage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
      <p className="text-sm font-medium text-emerald-600"><Link href="/">Kynthai</Link> · Compare</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Compare Kynthai with other medication apps</h1>
      <p data-speakable className="mt-6 text-lg leading-relaxed text-slate-700">
        Kynthai is the shared medication plan for US families: adult children and siblings see the
        same parent medication list, dose history and missed-dose alerts, with prescription-scan
        setup and adherence reports. It is a web app, new sign-in is temporarily paused, and it
        does not yet have native iOS or Android apps — so the honest comparisons below say plainly
        where established competitors win today.
      </p>
      <div className="mt-8 space-y-4">
        {COMPARISONS.map(item => (
          <article key={item.href} className="rounded-xl border border-slate-200 p-5">
            <h2 className="text-lg font-semibold text-slate-900">
              <Link className="text-emerald-700 underline" href={item.href}>{item.title}</Link>
            </h2>
            <p className="mt-2 text-slate-600">{item.desc}</p>
          </article>
        ))}
      </div>
      <p className="mt-8 text-sm text-slate-500">
        New to Kynthai? Start with <Link className="text-emerald-700 underline" href="/what-is-kynthai">what Kynthai is</Link>,
        then check <Link className="text-emerald-700 underline" href="/pricing">pricing</Link> and
        the <Link className="text-emerald-700 underline" href="/learn/best-medication-reminder-app-for-elderly-parents">guide for elderly parents</Link>.
      </p>
      <StructuredData includeSiteIdentity={false} pathname="/compare" pageType="CollectionPage" />
    </main>
  )
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

const path = '/learn/best-medication-reminder-app-for-elderly-parents'
const url = `https://kynthai.app${path}`
const title = 'How to Choose a Medication Reminder App for an Aging Parent'
const description = 'A US caregiver checklist: test reminders on your parent’s phone, check how remote alerts work and compare family plan limits.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: {
    title,
    description,
    url,
    type: 'article',
    locale: 'en_US',
    siteName: 'Kynthai',
    images: ['/og-image.png'],
  },
  twitter: { card: 'summary_large_image', title, description, images: ['/og-image.png'] },
}

const faq = [
  {
    q: 'What should I look for in a medication reminder app for an older parent?',
    a: 'Choose one your parent can use without help. Test a readable reminder, a simple way to mark a dose as taken, and an alert to the right caregiver if a dose remains unconfirmed.',
  },
  {
    q: 'Can a caregiver tell whether a medication was taken?',
    a: 'An app can show whether someone marked a dose as taken. An unconfirmed reminder is a reason to check in, not proof that a dose was missed.',
  },
  {
    q: 'Can I help manage a parent’s reminders from another state?',
    a: 'Yes, if the app supports shared access. In Kynthai Family Pro, US households can manage up to four profiles. Test caregiver access and alerts on both devices before relying on them.',
  },
]

export default function BestAppForElderlyParentsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16 text-foreground">
      <StructuredData includeSiteIdentity={false} pathname={path} pageType="Article" faqEntries={faq} />
      <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">
        <Link href="/">Kynthai</Link> · <Link href="/learn">Learn</Link>
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">{title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">Kynthai product guide · Updated December 13, 2026</p>
      <p className="mt-4 text-lg leading-relaxed text-foreground">
        There’s no single best app for every family. {faq[0].a} If you live apart, test the caregiver alert before you pay.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-foreground">Four checks to run before choosing</h2>
      <ol className="mt-4 list-decimal space-y-3 pl-5">
        <li><strong>Read and respond.</strong> Ask your parent to read a test reminder and mark it using their usual text size and sound settings.</li>
        <li><strong>Check a closed app.</strong> Try a test reminder with the screen locked and the browser closed. Check what the app documents about background delivery.</li>
        <li><strong>Test remote follow-up.</strong> With your parent’s permission, confirm who gets an unconfirmed-dose alert and who can see their medication list.</li>
        <li><strong>Check the plan.</strong> Confirm how many profiles and caregivers are supported, and whether remote alerts require a paid plan.</li>
      </ol>
      <p className="mt-5 leading-relaxed text-foreground">
        Use a dummy reminder for testing; don’t skip a real dose to test a feature. Keep a current medication list and discuss questions about timing or interactions with a pharmacist or clinician. See the <a className="underline" href="https://www.fda.gov/consumers/consumer-updates/5-medication-safety-tips-older-adults">FDA’s medication safety tips for older adults</a>.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-foreground">Where Kynthai fits</h2>
      <p className="mt-4 leading-relaxed text-foreground">
        Kynthai’s Free plan supports one profile. Family Pro supports up to four profiles and <Link className="underline" href="/features/caregiver-alerts">alerts for unconfirmed doses</Link>. Alerts depend on device settings and connectivity; they’re not a substitute for checking directly with your parent when you’re concerned.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-foreground">Common caregiver questions</h2>
      <dl className="mt-4 space-y-5">
        {faq.map(({ q, a }) => (
          <div key={q}>
            <dt className="font-semibold text-foreground">{q}</dt>
            <dd className="mt-1 leading-relaxed text-foreground">{a}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-8">
        <Link className="text-emerald-800 dark:text-emerald-300 underline" href="/pricing">Compare plans</Link>
        {' · '}
        <Link className="text-emerald-800 dark:text-emerald-300 underline" href="/download">Check device availability</Link>
      </p>
    </main>
  )
}

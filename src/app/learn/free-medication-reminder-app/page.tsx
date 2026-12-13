import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

const FAQS = [
  { q: "Does Kynthai Free include caregiver alerts?", a: "No. Linked caregiver alerts are not included in Free or Plus. Family Pro can alert a linked caregiver when a scheduled dose remains unconfirmed. Delivery is not guaranteed." },
  { q: "What does Kynthai Free include?", a: "One member profile, up to 10 medications, and personal reminders. No credit card is required to start." },
  { q: "Can I manage medication for more than one family member?", a: "Family Pro supports up to four family profiles. Free and Plus each support one profile." },
  { q: "Does an unconfirmed dose mean my parent missed it?", a: "No. An unconfirmed dose means the app did not record a confirmation. Check with your parent directly before assuming it was missed." },
]

export const metadata: Metadata = {
  title: 'Free Medication Reminder App: What Kynthai Includes — Kynthai',
  description:
    'Kynthai Free covers one profile and personal medication reminders. Linked caregiver alerts and up to four profiles are on Family Pro.',
  alternates: { canonical: 'https://kynthai.app/learn/free-medication-reminder-app' },
  openGraph: {
    title: 'Free Medication Reminder App: What Kynthai Includes',
    description: 'Kynthai Free covers one profile and personal medication reminders. Linked caregiver alerts and up to four profiles are on Family Pro.',
    url: 'https://kynthai.app/learn/free-medication-reminder-app',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Free Medication Reminder App' }],
    type: 'article',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Free Medication Reminder App: What Kynthai Includes',
    description: 'Kynthai Free covers one profile and personal medication reminders. Linked caregiver alerts and up to four profiles are on Family Pro.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

export default function FreeMedicationReminderAppPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/learn/free-medication-reminder-app" pageType="Article" faqEntries={FAQS} />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/learn">Learn</Link> · Free Medication Reminder App
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
          Free Medication Reminder App: What Kynthai Includes
        </h1>

        <p className="mt-3 text-sm text-muted-foreground">Kynthai product guide</p>
        <p className="mt-4 text-lg leading-relaxed text-foreground">
          Kynthai Free is for one person who wants to organize a medication schedule. It includes
          up to 10 medications and personal reminders. Alerts to a linked caregiver are on Family Pro.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-foreground">Free, Plus and Family Pro</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm text-foreground">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="p-2">Feature</th>
                <th scope="col" className="p-2">Free</th>
                <th scope="col" className="p-2">Plus</th>
                <th scope="col" className="p-2">Family Pro</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border">
                <th scope="row" className="p-2 font-medium">Member profiles</th>
                <td className="p-2">1</td><td className="p-2">1</td><td className="p-2">Up to 4</td>
              </tr>
              <tr className="border-b border-border">
                <th scope="row" className="p-2 font-medium">Personal reminders</th>
                <td className="p-2">Included</td><td className="p-2">Included</td><td className="p-2">Included</td>
              </tr>
              <tr className="border-b border-border">
                <th scope="row" className="p-2 font-medium">Linked caregiver alerts</th>
                <td className="p-2">Not included</td><td className="p-2">Not included</td><td className="p-2">Included</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-muted-foreground">
          See <Link className="text-emerald-800 underline dark:text-emerald-300" href="/pricing">current plans and pricing</Link> and
          {' '}<Link className="text-emerald-800 underline dark:text-emerald-300" href="/features/caregiver-alerts">how caregiver alerts work</Link>.
          An unconfirmed dose does not prove someone missed it. Alert delivery depends on device settings and connectivity.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-foreground">Start with a test reminder</h2>
        <p className="mt-4 text-muted-foreground">
          Create an account in your browser and set a test reminder on the device you plan to use.
          Check sound, notification permissions and what happens if the browser is closed.
          Do not change your medication schedule to test a reminder.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-foreground">Common questions</h2>
        <dl className="mt-4 space-y-5">
          {FAQS.map(({ q, a }) => (
            <div key={q}>
              <dt className="font-semibold text-foreground">{q}</dt>
              <dd className="mt-1 text-muted-foreground">{a}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-10 rounded-xl border border-emerald-200 bg-emerald-50 p-6">
          <h3 className="text-lg font-semibold text-emerald-900">Start using Kynthai for free today</h3>
          <p className="mt-2 text-emerald-700">
            No credit card required. Set up your first medication reminder in minutes.
          </p>
          <div className="mt-4 flex gap-3">
            <Link href="/register" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
              Get started free
            </Link>
            <Link href="/pricing" className="rounded-lg border border-emerald-600 px-4 py-2 text-sm font-medium text-emerald-600 hover:bg-emerald-100">
              View pricing
            </Link>
          </div>
        </div>

        <div className="mt-10 rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
          <p className="font-semibold text-slate-700">Sources &amp; References</p>
          <ul className="mt-2 list-disc pl-5 space-y-1">
            <li>CDC — <a href="https://www.cdc.gov/medicationsafety/index.html" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Medication Safety</a></li>
            <li>WHO — <a href="https://www.who.int/news-room/fact-sheets/detail/adherence-to-long-term-therapies-evidence-for-action" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Adherence to Long-Term Therapies</a></li>
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            <strong>Medical Disclaimer:</strong> This content is for informational purposes only and is not medical advice. Always consult a licensed healthcare provider before making changes to your medication routine. In an emergency, contact your local emergency services immediately.
          </p>
        </div>

        <p className="mt-10 text-sm text-slate-500">
          Related:{' '}
          <Link className="text-emerald-700 underline" href="/learn/best-medication-reminder-app">Best Medication Reminder App</Link>
          {' '}·{' '}
          <Link className="text-emerald-700 underline" href="/learn/medication-reminders">Medication Reminders</Link>
          {' '}·{' '}
          <Link className="text-emerald-700 underline" href="/learn/best-medication-reminder-app-for-elderly-parents">Medication Reminder App for Elderly Parents</Link>
        </p>
      </main>
    </>
  )
}

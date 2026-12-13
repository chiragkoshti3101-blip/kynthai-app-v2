import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

export const metadata: Metadata = {
  title: 'Caregiver Alerts — Keep Family in the Loop on Missed Doses',
  description:
    'See how Family Pro sends caregiver alerts for unconfirmed doses and what US families should know about setup, device limits, and delivery.',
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

const FAQ = [
  {
    q: 'Can Kynthai notify me when my parent misses a medication dose?',
    a: 'Family Pro can notify a linked caregiver when a scheduled dose remains unconfirmed after the escalation window. An unconfirmed dose does not prove that medication was missed. Check with the person directly.',
  },
  {
    q: 'Can I help a parent who lives in another state?',
    a: 'Caregivers in the United States do not need to live with the person they support. Family Pro supports up to four profiles. Set up the profiles and caregiver access, then test the alert on the devices you will actually use.',
  },
  {
    q: 'Will I always get an alert if the app is closed?',
    a: 'No. Delivery depends on device settings, permissions and connectivity. Do not rely on a closed web app for alerts or use Kynthai as an emergency monitoring service.',
  },
]

export default function CaregiverAlertsPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/features/caregiver-alerts" faqEntries={FAQ} />
      <main className="mx-auto max-w-3xl px-4 py-16 text-foreground">
        <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">
          <Link href="/">Kynthai</Link> · <Link href="/features">Features</Link> · Caregiver Alerts
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">Caregiver Alerts</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Keep family in the loop. On Family Pro, an unconfirmed dose can trigger a caregiver alert; delivery is not guaranteed.
          Coordinate care across up to 4 family members from one dashboard.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-foreground">How it works</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-foreground">
          <li>Create up to 4 family member profiles under one account.</li>
          <li>Assign a caretaker role to family members who should receive alerts.</li>
          <li>On Family Pro, a dose still unconfirmed after the escalation window can trigger a caretaker alert. Check with the person before assuming they missed a dose. Delivery depends on device settings and connectivity.</li>
          <li>Caretakers can view adherence history, upcoming doses, and missed-dose trends on the dashboard.</li>
          <li>SOS alerts can help notify linked contacts. For an emergency, call local emergency services directly.</li>
        </ol>

        <h2 className="mt-10 text-xl font-semibold text-foreground">Questions about caregiver alerts</h2>
        <dl className="mt-4 space-y-5">
          {FAQ.map(({ q, a }) => (
            <div key={q}>
              <dt className="font-semibold text-foreground">{q}</dt>
              <dd className="mt-1 leading-relaxed text-foreground">{a}</dd>
            </div>
          ))}
        </dl>

        <h2 className="mt-10 text-xl font-semibold text-foreground">Plans & limits</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-foreground">
          <li><strong>Free:</strong> 1 member profile. No caretaker escalation.</li>
          <li><strong>Plus ($19.99/mo or $119/yr):</strong> 1 member profile. No caretaker escalation.</li>
          <li><strong>Family Pro ($39.99/mo or $249/yr):</strong> Up to 4 member profiles, caregiver dashboard and escalation alerts for unconfirmed doses.</li>
        </ul>

        <h2 className="mt-10 text-xl font-semibold text-foreground">Privacy & security</h2>
        <p className="mt-4 leading-relaxed text-muted-foreground">
          Give access only to people involved in care. For details about how Kynthai handles data,
          see the <Link className="underline" href="/privacy">privacy policy</Link>.
        </p>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/login" className="inline-flex min-h-11 items-center rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">
            Get started free
          </Link>
          <Link href="/pricing" className="rounded-full border border-emerald-200 px-5 py-2.5 text-sm font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950">
            View pricing
          </Link>
        </div>
      </main>
    </>
  )
}

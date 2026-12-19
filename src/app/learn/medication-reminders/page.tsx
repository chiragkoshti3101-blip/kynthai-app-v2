import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

const FAQS = [
  { q: 'Why are medication reminders important?', a: 'Medication reminders improve adherence by providing timely, consistent prompts. Studies show up to 50% of patients don\'t take medications as prescribed. Reminders reduce missed doses, prevent complications, and support chronic disease management.' },
  { q: 'What is the best medication reminder app?', a: 'The best medication reminder app depends on your needs. Look for features like multiple medication support, caregiver alerts, drug interaction checking, family sharing, and adherence tracking. Kynthai offers all of these in a privacy-first app.' },
  { q: 'How do I build a reliable medication routine?', a: 'List all medications with dosages and times, set consistent times linked to daily habits, use a medication reminder app with caregiver notifications, track adherence weekly, and involve family members in care coordination.' },
  { q: 'Can medication reminders help elderly parents?', a: 'Yes. Medication reminder apps with caregiver alerts let family members monitor adherence remotely. Apps like Kynthai provide large-text interfaces, persistent notifications, and missed-dose alerts for aging parents.' },
]

export const metadata: Metadata = {
  title: 'Medication Reminders — Why They Matter & How to Build a Routine',
  description:
    'Medication reminders improve adherence and health outcomes. Learn why reminders matter, how they work, and tips for building a reliable medication routine for your family.',
  alternates: { canonical: 'https://kynthai.app/learn/medication-reminders' },
  openGraph: {
    title: 'Medication Reminders — Why They Matter & How to Build a Routine',
    description:
      'Medication reminders improve adherence and health outcomes. Learn why reminders matter, how they work, and tips for building a reliable medication routine.',
    url: 'https://kynthai.app/learn/medication-reminders',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Medication Reminders' }],
    type: 'article',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Medication Reminders — Why They Matter & How to Build a Routine',
    description:
      'Medication reminders improve adherence and health outcomes. Learn why reminders matter and how to build a reliable routine.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

export default function MedicationRemindersPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/learn/medication-reminders" pageType="Article" faqEntries={FAQS} />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/learn">Learn</Link> · Medication Reminders
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Medication Reminders: Why They Matter and How to Build a Reliable Routine
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>By <strong className="text-slate-700">Chirag Kosti</strong>, Founder of Kynthai</span>
          <span>·</span>
          <span>Last updated: December 19, 2026</span>
        </div>

        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          Medication reminders are one of the most effective tools for improving medication adherence.
          Whether you manage your own prescriptions or care for a family member, a consistent reminder
          system reduces missed doses, prevents complications, and gives peace of mind.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Why Medication Reminders Matter</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Studies show that up to 50% of patients do not take medications as prescribed. Missed doses
          can lead to worsening conditions, hospitalizations, and increased healthcare costs. Medication
          reminders address this by providing timely, consistent prompts that help patients stay on
          track.
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Reduce missed or double doses</li>
          <li>Improve chronic disease management (diabetes, hypertension, heart disease)</li>
          <li>Support elderly patients and caregivers</li>
          <li>Build long-term healthy habits</li>
          <li>Provide accountability for families managing care together</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Types of Medication Reminders</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Not all reminders are equal. Here are the most common types:
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>
            <strong>Phone alarms</strong> — Simple but easy to dismiss or ignore. No tracking or
            caregiver visibility.
          </li>
          <li>
            <strong>Pill organizers</strong> — Physical boxes with compartments. Helpful but no
            digital alerts or remote monitoring.
          </li>
          <li>
            <strong>Medication reminder apps</strong> — Smart apps like Kynthai that send push
            notifications, track adherence, and alert caregivers when doses are missed.
          </li>
          <li>
            <strong>Smart pill dispensers</strong> — Automated dispensers with built-in alarms.
            Expensive but effective for complex regimens.
          </li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">How to Build a Reliable Medication Routine</h2>
        <ol className="mt-4 list-decimal pl-6 space-y-2 text-slate-600">
          <li>
            <strong>List all medications</strong> — Include prescription drugs, over-the-counter meds,
            vitamins, and supplements with their dosages and times.
          </li>
          <li>
            <strong>Set consistent times</strong> — Link medication times to daily habits (meals,
            bedtime) for better recall.
          </li>
          <li>
            <strong>Use a medication reminder app</strong> — Choose an app that supports multiple
            medications, recurring schedules, and caregiver notifications.
          </li>
          <li>
            <strong>Track adherence</strong> — Review your medication history weekly to spot patterns
            of missed doses.
          </li>
          <li>
            <strong>Involve family</strong> — Share medication schedules with caregivers so they can
            help monitor and support.
          </li>
        </ol>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Medication Reminders for Families</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          When caring for aging parents or children with chronic conditions, medication management
          becomes a family responsibility. A shared medication reminder app lets everyone stay
          informed, receive alerts, and coordinate care — even from a distance.
        </p>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Kynthai is designed for exactly this: it provides smart medication reminders, caregiver
          notifications, drug interaction checks, and family care coordination — all in one
          privacy-first app.
        </p>

        <div className="mt-10 rounded-xl border border-emerald-200 bg-emerald-50 p-6">
          <h3 className="text-lg font-semibold text-emerald-900">Preparing for launch?</h3>
          <p className="mt-2 text-emerald-700">
            Kynthai is preparing its US launch and sign-in is paused. Join the founding waitlist for priority access to your first medication reminder at launch.
          </p>
          <div className="mt-4 flex gap-3">
            <Link
              href="/#founding-waitlist"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Join founding waitlist
            </Link>
            <Link
              href="/pricing"
              className="rounded-lg border border-emerald-600 px-4 py-2 text-sm font-medium text-emerald-600 hover:bg-emerald-100"
            >
              View pricing
            </Link>
          </div>
        </div>

        <div className="mt-10 rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
          <p className="font-semibold text-slate-700">Sources &amp; References</p>
          <ul className="mt-2 list-disc pl-5 space-y-1">
            <li>
              World Health Organization — <a href="https://www.who.int/news-room/fact-sheets/detail/adherence-to-long-term-therapies-evidence-for-action" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Adherence to Long-Term Therapies</a>
            </li>
            <li>
              CDC — <a href="https://www.cdc.gov/medicationsafety/index.html" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Medication Safety</a>
            </li>
            <li>
              National Institutes of Health — <a href="https://www.nhlbi.nih.gov/health/heart-healthy-living/medication-adherence" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Medication Adherence</a>
            </li>
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            <strong>Medical Disclaimer:</strong> This content is for informational purposes only and is not medical advice.
            Always consult a licensed healthcare provider before making changes to your medication routine.
            In an emergency, contact your local emergency services immediately.
          </p>
        </div>

        <p className="mt-10 text-sm text-slate-500">
          Related:{' '}
          <Link className="text-emerald-700 underline" href="/learn/best-medication-reminder-app">
            Best Medication Reminder App
          </Link>{' '}
          ·{' '}
          <Link className="text-emerald-700 underline" href="/learn/drug-interactions">
            Drug Interactions
          </Link>{' '}
          ·{' '}
          <Link className="text-emerald-700 underline" href="/learn/family-health-management">
            Family Health Management
          </Link>
        </p>
      </main>
    </>
  )
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

const FAQS = [
  { q: 'What is a drug interaction?', a: 'A drug interaction occurs when one medication changes how another medication works, making it less effective, increasing side effects, or causing new health problems. Interactions can occur between prescription drugs, OTC medications, supplements, and food.' },
  { q: 'How do I check for drug interactions?', a: 'Use a medication app with built-in interaction checking (like Kynthai), ask your pharmacist, consult your doctor, use online interaction checkers, and keep an updated medication list.' },
  { q: 'Who is at highest risk for drug interactions?', a: 'Seniors taking 5+ medications (polypharmacy), patients with chronic conditions, people using multiple pharmacies or doctors, those taking supplements alongside prescriptions, and individuals with impaired liver or kidney function.' },
  { q: 'Can food interact with medications?', a: 'Yes. Certain foods affect medication absorption. For example, calcium can reduce absorption of some antibiotics, and grapefruit juice can interfere with drug metabolism. Always check food-drug interactions with your pharmacist.' },
]

export const metadata: Metadata = {
  title: 'Drug Interactions — What They Are & How to Check for Them',
  description:
    'Learn what drug interactions are, how they happen, the most common types, and how to check for dangerous interactions between your medications.',
  alternates: { canonical: 'https://kynthai.app/learn/drug-interactions' },
  openGraph: {
    title: 'Drug Interactions — What They Are & How to Check for Them',
    description:
      'Learn what drug interactions are, how they happen, and how to check for dangerous interactions between your medications.',
    url: 'https://kynthai.app/learn/drug-interactions',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Drug Interactions' }],
    type: 'article',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Drug Interactions — What They Are & How to Check',
    description: 'Learn what drug interactions are and how to check for them.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

export default function DrugInteractionsPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/learn/drug-interactions" pageType="Article" faqEntries={FAQS} />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/learn">Learn</Link> · Drug Interactions
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Drug Interactions: What They Are and How to Check for Them
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>By <strong className="text-slate-700">Chirag Kosti</strong>, Founder of Kynthai</span>
          <span>·</span>
          <span>Last updated: December 19, 2026</span>
        </div>

        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          Drug interactions occur when two or more medications affect each other's effectiveness or
          cause harmful side effects. They are a leading cause of adverse drug events, especially for
          patients taking multiple medications. Understanding and checking for interactions is
          essential for safe medication management.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">What Is a Drug Interaction?</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          A drug interaction happens when one drug changes the way another drug works. This can make
          medications less effective, increase side effects, or cause new health problems. Interactions
          can occur between:
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Two or more prescription medications</li>
          <li>Prescription drugs and over-the-counter (OTC) medications</li>
          <li>Medications and supplements or vitamins</li>
          <li>Medications and food or beverages (e.g., grapefruit juice)</li>
          <li>Medications and alcohol</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Types of Drug Interactions</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>
            <strong>Pharmacokinetic interactions</strong> — One drug changes how the body absorbs,
            distributes, metabolizes, or eliminates another drug. Example: one medication slowing the
            breakdown of another, leading to toxic levels.
          </li>
          <li>
            <strong>Pharmacodynamic interactions</strong> — Two drugs have additive or opposing effects
            on the body. Example: two blood thinners increasing bleeding risk.
          </li>
          <li>
            <strong>Duplicate therapy</strong> — Taking two medications from the same class (e.g., two
            NSAIDs) increasing side effect risk without added benefit.
          </li>
          <li>
            <strong>Food-drug interactions</strong> — Certain foods affect medication absorption.
            Example: calcium reducing absorption of some antibiotics.
          </li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Who Is at Highest Risk?</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Seniors taking 5 or more medications (polypharmacy)</li>
          <li>Patients with chronic conditions (diabetes, heart disease, kidney disease)</li>
          <li>People using multiple pharmacies or doctors</li>
          <li>Those taking supplements or herbal remedies alongside prescriptions</li>
          <li>Individuals with impaired liver or kidney function</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">How to Check for Drug Interactions</h2>
        <ol className="mt-4 list-decimal pl-6 space-y-2 text-slate-600">
          <li>
            <strong>Use a medication reminder app with interaction checking</strong> — Apps like Kynthai
            automatically flag potential interactions when you add a new medication.
          </li>
          <li>
            <strong>Ask your pharmacist</strong> — Pharmacists are trained to identify interactions
            across your full medication list.
          </li>
          <li>
            <strong>Consult your doctor</strong> — Especially when starting, stopping, or changing
            medications.
          </li>
          <li>
            <strong>Use online interaction checkers</strong> — Free tools like Drugs.com or WebMD can
            provide quick checks, but always confirm with a professional.
          </li>
          <li>
            <strong>Keep an updated medication list</strong> — Bring it to every appointment and pharmacy
            visit.
          </li>
        </ol>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Prevention Tips</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Use a single pharmacy for all prescriptions when possible</li>
          <li>Keep a complete, updated medication list (including OTC and supplements)</li>
          <li>Inform all healthcare providers about every medication you take</li>
          <li>Read medication labels and warning stickers carefully</li>
          <li>Never start or stop a medication without consulting your doctor</li>
          <li>Use an app that checks interactions automatically</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">How Kynthai Helps</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Kynthai includes built-in drug interaction checking. When you add a new medication, the app
          automatically checks for potential interactions with your existing medications and alerts
          you. Combined with medication reminders, adherence tracking, and family sharing, Kynthai
          helps you stay safe and organized.
        </p>

        <div className="mt-10 rounded-xl border border-emerald-200 bg-emerald-50 p-6">
          <h3 className="text-lg font-semibold text-emerald-900">Check your medications for interactions</h3>
          <p className="mt-2 text-emerald-700">
            Add your medications to Kynthai and get automatic interaction alerts. Sign-in is paused; join the founding waitlist for priority US launch access.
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
              FDA — <a href="https://www.fda.gov/drugs/drug-interactions-labeling/drug-interactions-what-you-should-know" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Drug Interactions: What You Should Know</a>
            </li>
            <li>
              NIH National Library of Medicine — <a href="https://medlineplus.gov/drugreactions.html" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Drug Reactions and Interactions</a>
            </li>
            <li>
              CDC — <a href="https://www.cdc.gov/medicationsafety/index.html" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Medication Safety</a>
            </li>
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            <strong>Medical Disclaimer:</strong> This content is for informational purposes only and is not medical advice.
            Always consult a licensed healthcare provider or pharmacist before making changes to your medication routine.
            In an emergency, contact your local emergency services immediately.
          </p>
        </div>

        <p className="mt-10 text-sm text-slate-500">
          Related:{' '}
          <Link className="text-emerald-700 underline" href="/learn/medication-reminders">
            Medication Reminders
          </Link>{' '}
          ·{' '}
          <Link className="text-emerald-700 underline" href="/learn/family-health-management">
            Family Health Management
          </Link>{' '}
          ·{' '}
          <Link className="text-emerald-700 underline" href="/learn/best-medication-reminder-app">
            Best Medication Reminder App
          </Link>
        </p>
      </main>
    </>
  )
}

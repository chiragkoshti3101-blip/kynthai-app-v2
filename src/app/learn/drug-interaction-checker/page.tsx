import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

const FAQS = [
  { q: 'What is a drug interaction checker?', a: 'A drug interaction checker is a tool that analyzes your medication list and flags potential interactions between drugs, supplements, and food. Apps like Kynthai include built-in interaction checking that runs automatically when you add medications.' },
  { q: 'How do I check for drug interactions?', a: 'You can check drug interactions by using a medication app with built-in interaction checking (like Kynthai), asking your pharmacist, consulting your doctor, using online tools like Drugs.com, and keeping an updated medication list.' },
  { q: 'What are common drug interactions?', a: 'Common drug interactions include blood thinners with NSAIDs (increased bleeding), statins with grapefruit juice (toxic levels), antibiotics with calcium (reduced absorption), ACE inhibitors with potassium supplements (high potassium), and SSRIs with NSAIDs (GI bleeding risk).' },
  { q: 'Can food interact with medications?', a: 'Yes. Grapefruit juice affects many drugs by inhibiting liver enzymes. Calcium reduces absorption of some antibiotics. Vitamin K-rich foods interfere with warfarin. Alcohol can interact with many medications. Always check with your pharmacist.' },
  { q: 'How do I prevent dangerous drug interactions?', a: 'Prevent dangerous interactions by using a single pharmacy, keeping an updated medication list, informing all providers of all medications, using an app that checks interactions automatically, reading labels carefully, and never starting or stopping medications without consulting your doctor.' },
  { q: 'Are drug interaction checker apps accurate?', a: 'Drug interaction checker apps provide helpful screening but should not replace professional medical advice. Always verify findings with your pharmacist or doctor, especially for complex regimens or serious conditions.' },
]

export const metadata: Metadata = {
  title: 'Drug Interaction Checker — How to Check & Prevent Dangerous Interactions',
  description:
    'Learn how to check for drug interactions, common dangerous combinations, food-drug interactions, and tools to keep your medications safe. Includes prevention tips.',
  alternates: { canonical: 'https://kynthai.app/learn/drug-interaction-checker' },
  openGraph: {
    title: 'Drug Interaction Checker — How to Check & Prevent Dangerous Interactions',
    description: 'How to check for drug interactions, common dangerous combinations, and prevention tools.',
    url: 'https://kynthai.app/learn/drug-interaction-checker',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Drug Interaction Checker' }],
    type: 'article',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Drug Interaction Checker',
    description: 'How to check for and prevent dangerous drug interactions.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

export default function DrugInteractionCheckerPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/learn/drug-interaction-checker" pageType="Article" faqEntries={FAQS} />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/learn">Learn</Link> · Drug Interactions
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Drug Interaction Checker: How to Check and Prevent Dangerous Interactions
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>By <strong className="text-slate-700">Chirag Kosti</strong>, Founder of Kynthai</span>
          <span>·</span>
          <span>Last updated: December 19, 2026</span>
        </div>

        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          Drug interactions are a leading cause of adverse drug events, especially for patients taking
          multiple medications. This guide explains how to check for drug interactions, the most common
          dangerous combinations, and tools to keep your medications safe.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">What Is a Drug Interaction Checker?</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          A drug interaction checker is a tool that analyzes your medication list and identifies
          potential interactions between drugs, supplements, vitamins, and food. Modern medication apps
          like Kynthai include built-in interaction checking that runs automatically when you add or
          modify medications, providing real-time alerts.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">How to Check for Drug Interactions</h2>
        <ol className="mt-4 list-decimal pl-6 space-y-2 text-slate-600">
          <li><strong>Use a medication app with built-in checking</strong> — Kynthai automatically flags interactions when you add medications.</li>
          <li><strong>Ask your pharmacist</strong> — Pharmacists are trained to identify interactions across your full medication profile.</li>
          <li><strong>Consult your doctor</strong> — Especially when starting, stopping, or changing any medication.</li>
          <li><strong>Use online interaction checkers</strong> — Free tools like Drugs.com, WebMD, or Medscape provide quick screening.</li>
          <li><strong>Keep an updated medication list</strong> — Bring it to every appointment and pharmacy visit.</li>
          <li><strong>Use a single pharmacy</strong> — This allows your pharmacist to see your complete medication profile.</li>
        </ol>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Common Drug Interactions</h2>
        <div className="mt-4 space-y-4">
          <div className="rounded-lg border border-slate-200 p-4">
            <h3 className="font-semibold text-slate-800">Blood Thinners + NSAIDs</h3>
            <p className="mt-1 text-slate-600">Combining warfarin or aspirin with ibuprofen or naproxen significantly increases bleeding risk. Use acetaminophen instead when possible.</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-4">
            <h3 className="font-semibold text-slate-800">Statins + Grapefruit Juice</h3>
            <p className="mt-1 text-slate-600">Grapefruit juice inhibits liver enzymes that metabolize statins, potentially leading to toxic drug levels and muscle damage.</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-4">
            <h3 className="font-semibold text-slate-800">Antibiotics + Calcium/Iron</h3>
            <p className="mt-1 text-slate-600">Calcium and iron supplements reduce absorption of certain antibiotics (like ciprofloxacin). Separate dosing by 2-4 hours.</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-4">
            <h3 className="font-semibold text-slate-800">ACE Inhibitors + Potassium</h3>
            <p className="mt-1 text-slate-600">ACE inhibitors (like lisinopril) combined with potassium supplements or salt substitutes can cause dangerous hyperkalemia (high potassium).</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-4">
            <h3 className="font-semibold text-slate-800">SSRIs + NSAIDs</h3>
            <p className="mt-1 text-slate-600">Combining antidepressants (SSRIs) with NSAIDs increases the risk of gastrointestinal bleeding. Consider PPI protection.</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-4">
            <h3 className="font-semibold text-slate-800">Diuretics + NSAIDs</h3>
            <p className="mt-1 text-slate-600">NSAIDs can reduce the effectiveness of diuretics and increase kidney damage risk, especially in elderly patients.</p>
          </div>
        </div>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Food-Drug Interactions</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li><strong>Grapefruit juice</strong> — Affects metabolism of statins, calcium channel blockers, and many other drugs</li>
          <li><strong>Calcium-rich foods</strong> — Reduce absorption of certain antibiotics (fluoroquinolones, tetracyclines)</li>
          <li><strong>Vitamin K-rich foods</strong> — Interfere with warfarin effectiveness (leafy greens)</li>
          <li><strong>Alcohol</strong> — Interacts with many medications including acetaminophen, metronidazole, and sedatives</li>
          <li><strong>Dairy products</strong> — Can reduce absorption of certain antibiotics (tetracyclines)</li>
          <li><strong>High-fiber foods</strong> — May reduce absorption of some medications (levothyroxine)</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Drug Interactions in Elderly Patients</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Seniors are at highest risk for drug interactions due to polypharmacy (taking 5+ medications),
          age-related changes in drug metabolism, and multiple chronic conditions. Studies show that
          elderly patients experience adverse drug events at 2-3 times the rate of younger adults.
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Seniors take an average of 4-5 prescription medications daily</li>
          <li>Age-related kidney and liver changes slow drug metabolism</li>
          <li>Multiple specialists may prescribe without full medication visibility</li>
          <li>Cognitive changes can lead to dosing errors</li>
          <li>Use a medication app with interaction checking and caregiver alerts</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">How to Prevent Dangerous Drug Interactions</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Use a single pharmacy for all prescriptions</li>
          <li>Keep a complete, updated medication list (including OTC and supplements)</li>
          <li>Inform all healthcare providers about every medication and supplement</li>
          <li>Use an app that checks interactions automatically (like Kynthai)</li>
          <li>Read medication labels and warning stickers carefully</li>
          <li>Never start or stop a medication without consulting your doctor</li>
          <li>Ask your pharmacist about food-drug interactions for each new prescription</li>
          <li>Review medications annually with your doctor (deprescribing review)</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">How Kynthai Helps</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Kynthai includes built-in drug interaction checking that automatically flags potential
          interactions when you add new medications. Combined with medication reminders, adherence
          tracking, and family sharing, Kynthai helps you stay safe and organized across your entire
          medication regimen.
        </p>

        <div className="mt-10 rounded-xl border border-emerald-200 bg-emerald-50 p-6">
          <h3 className="text-lg font-semibold text-emerald-900">Check your medications for interactions</h3>
          <p className="mt-2 text-emerald-700">
            Add your medications to Kynthai and get automatic interaction alerts. Sign-in is paused; join the founding waitlist for priority US launch access.
          </p>
          <div className="mt-4 flex gap-3">
            <Link href="/#founding-waitlist" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
              Join founding waitlist
            </Link>
            <Link href="/pricing" className="rounded-lg border border-emerald-600 px-4 py-2 text-sm font-medium text-emerald-600 hover:bg-emerald-100">
              View pricing
            </Link>
          </div>
        </div>

        <div className="mt-10 rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
          <p className="font-semibold text-slate-700">Sources &amp; References</p>
          <ul className="mt-2 list-disc pl-5 space-y-1">
            <li>FDA — <a href="https://www.fda.gov/drugs/drug-interactions-labeling/drug-interactions-what-you-should-know" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Drug Interactions: What You Should Know</a></li>
            <li>NIH National Library of Medicine — <a href="https://medlineplus.gov/drugreactions.html" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Drug Reactions and Interactions</a></li>
            <li>CDC — <a href="https://www.cdc.gov/medicationsafety/index.html" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Medication Safety</a></li>
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            <strong>Medical Disclaimer:</strong> This content is for informational purposes only and is not medical advice. Always consult a licensed healthcare provider or pharmacist before making changes to your medication routine. In an emergency, contact your local emergency services immediately.
          </p>
        </div>

        <p className="mt-10 text-sm text-slate-500">
          Related:{' '}
          <Link className="text-emerald-700 underline" href="/learn/drug-interactions">Drug Interactions</Link>
          {' '}·{' '}
          <Link className="text-emerald-700 underline" href="/learn/medication-reminders">Medication Reminders</Link>
          {' '}·{' '}
          <Link className="text-emerald-700 underline" href="/learn/best-medication-reminder-app">Best Medication Reminder App</Link>
        </p>
      </main>
    </>
  )
}

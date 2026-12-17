import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

import { FAMILY_MONTHLY_LABEL, FAMILY_YEARLY_LABEL, PLUS_MONTHLY_LABEL, PLUS_YEARLY_LABEL } from '@/lib/currency';
export const metadata: Metadata = {
  title: 'Drug Interaction Checker — Check Medication Safety',
  description:
    'Kynthai drug interaction checker: flags potential interactions between medications, supplements, and food. Built into every medication add.',
  alternates: { canonical: 'https://kynthai.app/features/drug-interactions' },
  openGraph: {
    title: 'Kynthai Drug Interaction Checker',
    description: 'Check for drug, supplement, and food interactions.',
    url: 'https://kynthai.app/features/drug-interactions',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai drug interactions' }],
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kynthai Drug Interaction Checker',
    description: 'Check for drug, supplement, and food interactions.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

const STATUS = [
  { feature: 'Drug-drug interaction checking', status: 'Live', note: 'All plans' },
  { feature: 'Drug-food interaction checking', status: 'Live', note: 'All plans' },
  { feature: 'Interaction check on new medication add', status: 'Live', note: 'Automatic' },
  { feature: 'AI-powered interaction analysis', status: 'Live', note: 'Plus plan and above (unlimited)' },
  { feature: 'Interaction severity ratings', status: 'Live', note: 'Informational only' },
  { feature: 'Clinical-grade interaction database (e.g., Lexicomp)', status: 'Not available', note: 'Kynthai uses AI-informed checks, not a licensed clinical database' },
] as const

export default function DrugInteractionsPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/features/drug-interactions" />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/features">Features</Link> · Drug Interactions
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Drug Interaction Checker</h1>
        <p className="mt-4 text-lg text-slate-600">
          Before you take a new medication, Kynthai checks it against your current list for potential
          interactions with other drugs, supplements, and food.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">How it works</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-slate-700">
          <li>When you add a new medication, Kynthai automatically compares it against your existing list.</li>
          <li>AI analyzes potential interactions between the new drug and your current medications.</li>
          <li>Drug-food interactions are also checked (e.g., grapefruit with certain statins).</li>
          <li>Results show interaction type, severity level, and a plain-language explanation.</li>
          <li>You are advised to consult your pharmacist or doctor before making changes.</li>
        </ol>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Important limitations</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-slate-700">
          <li>Kynthai's interaction checker is <strong>AI-informed</strong> and not a licensed clinical drug database (e.g., not Lexicomp or Micromedex).</li>
          <li>Interactions may not be exhaustive. New drug combinations may not be covered.</li>
          <li>Severity ratings are informational. Always consult a pharmacist or physician for clinical decisions.</li>
          <li>Does not account for individual factors like age, kidney function, or genetics.</li>
          <li><strong>Not a substitute for professional medical advice.</strong> See our <Link href="/medical-disclaimer" className="text-emerald-700 underline">Medical Disclaimer</Link>.</li>
        </ul>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Feature status</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left">
                <th className="py-2 pr-4 font-semibold text-slate-900">Capability</th>
                <th className="py-2 pr-4 font-semibold text-slate-900">Status</th>
                <th className="py-2 font-semibold text-slate-900">Notes</th>
              </tr>
            </thead>
            <tbody>
              {STATUS.map((s) => (
                <tr key={s.feature} className="border-b border-slate-100">
                  <td className="py-2 pr-4 text-slate-700">{s.feature}</td>
                  <td className="py-2 pr-4 font-medium text-emerald-700">{s.status}</td>
                  <td className="py-2 text-slate-500">{s.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Plans & limits</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-slate-700">
          <li><strong>Free:</strong> Drug interaction checks included (limited AI chats: 3/day).</li>
          <li><strong>Plus ({PLUS_MONTHLY_LABEL}/mo or {PLUS_YEARLY_LABEL}/yr):</strong> Interaction checks with AI chat fair use (300/month on Plus).</li>
          <li><strong>Family Pro ({FAMILY_MONTHLY_LABEL}/mo or {FAMILY_YEARLY_LABEL}/yr):</strong> Everything in Plus for all 4 members.</li>
        </ul>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Privacy & security</h2>
        <p className="mt-4 leading-relaxed text-slate-600">
          Medication lists are encrypted at rest (AES-256-GCM). Interaction checks are processed by AI
          inference providers under data-processing agreements. De-identified medication names may be sent
          for analysis; health data is not used to train vendor models.
        </p>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/login" className="inline-flex min-h-11 items-center rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">
            Get started free
          </Link>
          <Link href="/pricing" className="rounded-full border border-emerald-200 px-5 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
            View pricing
          </Link>
        </div>
      </main>
    </>
  )
}

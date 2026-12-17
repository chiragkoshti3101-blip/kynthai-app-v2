import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

import { FAMILY_MONTHLY_LABEL, FAMILY_YEARLY_LABEL, PLUS_MONTHLY_LABEL, PLUS_YEARLY_LABEL } from '@/lib/currency';
export const metadata: Metadata = {
  title: 'Prescription Scanning — Add Medications by Camera',
  description:
    'Kynthai prescription scanning: photograph a prescription label and AI extracts medication names, doses, and schedules. Plus plan and above.',
  alternates: { canonical: 'https://kynthai.app/features/prescription-scanning' },
  openGraph: {
    title: 'Kynthai Prescription Scanning',
    description: 'AI-powered prescription and medicine label scanning.',
    url: 'https://kynthai.app/features/prescription-scanning',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai prescription scanning' }],
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kynthai Prescription Scanning',
    description: 'AI-powered prescription and medicine label scanning.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

const STATUS = [
  { feature: 'Prescription label scanning (camera)', status: 'Live', note: 'Plus plan and above' },
  { feature: 'Medicine identification from photo', status: 'Live', note: 'Plus plan and above' },
  { feature: 'Auto-create medications from scan', status: 'Live', note: 'Plus plan and above' },
  { feature: 'Drug interaction check on scanned meds', status: 'Live', note: 'All plans' },
  { feature: 'Offline scanning', status: 'Not available', note: 'Requires internet connection' },
] as const

export default function PrescriptionScanningPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/features/prescription-scanning" />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/features">Features</Link> · Prescription Scanning
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Prescription Scanning</h1>
        <p className="mt-4 text-lg text-slate-600">
          Add medications by camera instead of typing. Photograph a prescription label and Kynthai's AI
          extracts the medication name, dose, and schedule automatically.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">How it works</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-slate-700">
          <li>Open the medication add screen and tap "Scan prescription" or "Identify medicine".</li>
          <li>Take a photo of the prescription label or pill bottle using your device camera.</li>
          <li>Kynthai's AI (vision model) extracts medication name, strength, and dosage instructions.</li>
          <li>Review the extracted information — you can edit before saving.</li>
          <li>Save the medication. Kynthai automatically checks for drug interactions with your existing list.</li>
        </ol>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Accuracy & limits</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-slate-700">
          <li>AI extraction is not 100% accurate. Always verify extracted details against the original label.</li>
          <li>Works best with clear, well-lit photos of printed labels.</li>
          <li>Handwritten prescriptions may not be recognized reliably.</li>
          <li>Requires an internet connection — scanning is processed by AI inference servers.</li>
          <li>Scanned images are encrypted at rest (AES-256-GCM). Scanning sends the image to a configured AI inference provider (see the privacy policy sub-processor list); provider retention/training terms apply.</li>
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
          <li><strong>Free:</strong> Manual medication entry only. No scanning.</li>
          <li><strong>Plus ({PLUS_MONTHLY_LABEL}/mo or {PLUS_YEARLY_LABEL}/yr):</strong> Unlimited prescription scanning and medicine identification.</li>
          <li><strong>Family Pro ({FAMILY_MONTHLY_LABEL}/mo or {FAMILY_YEARLY_LABEL}/yr):</strong> Everything in Plus for all 4 members.</li>
        </ul>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Privacy & security</h2>
        <p className="mt-4 leading-relaxed text-slate-600">
          Prescription images are encrypted at rest (AES-256-GCM) and transmitted over TLS.
          Images are processed by a configured AI inference provider (NVIDIA NIM, OpenAI, or
          Cline — see the privacy policy sub-processor list for what is sent and the retention
          caveats). You can delete scanned images at any time.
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

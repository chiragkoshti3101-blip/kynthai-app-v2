import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

export const metadata: Metadata = {
  title: 'Health Resources — Medication Management & Family Health Links',
  description:
    'Curated health resources for medication management, drug interactions, family caregiving, and senior health. Free reference guide from Kynthai.',
  alternates: { canonical: 'https://kynthai.app/resources' },
  openGraph: {
    title: 'Health Resources — Medication Management & Family Health',
    description: 'Curated health resources for medication management, drug interactions, and family caregiving.',
    url: 'https://kynthai.app/resources',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Health Resources' }],
    type: 'website',
    locale: 'en_US',
  },
  robots: { index: true, follow: true },
}

const RESOURCE_CATEGORIES = [
  {
    title: 'Medication Adherence',
    links: [
      { name: 'WHO — Adherence to Long-Term Therapies', url: 'https://www.who.int/news-room/fact-sheets/detail/adherence-to-long-term-therapies-evidence-for-action', desc: 'World Health Organization evidence on medication adherence' },
      { name: 'CDC — Medication Safety', url: 'https://www.cdc.gov/medicationsafety/index.html', desc: 'CDC medication safety programs and data' },
      { name: 'NIH — Medication Adherence', url: 'https://www.nhlbi.nih.gov/health/heart-healthy-living/medication-adherence', desc: 'National Institutes of Health adherence resources' },
      { name: 'Kynthai — How to Improve Medication Adherence', url: 'https://kynthai.app/learn/how-to-improve-medication-adherence', desc: 'Practical strategies to improve adherence' },
    ],
  },
  {
    title: 'Drug Interactions & Safety',
    links: [
      { name: 'FDA — Drug Interactions', url: 'https://www.fda.gov/drugs/drug-interactions-labeling/drug-development-and-drug-interactions-table-substrates-inhibitors-and-inducers', desc: 'FDA drug interaction tables and guidance' },
      { name: 'MedlinePlus — Drug Information', url: 'https://medlineplus.gov/druginformation.html', desc: 'NIH drug information database' },
      { name: 'Kynthai — Drug Interaction Checker Guide', url: 'https://kynthai.app/learn/drug-interaction-checker', desc: 'How to check for drug interactions' },
      { name: 'Kynthai — Drug Interactions Guide', url: 'https://kynthai.app/learn/drug-interactions', desc: 'Understanding drug interactions' },
    ],
  },
  {
    title: 'Caregiver Resources',
    links: [
      { name: 'AARP — Caregiving', url: 'https://www.aarp.org/caregiving/', desc: 'AARP caregiver resources and support' },
      { name: 'Caregiver Action Network', url: 'https://www.caregiveraction.org/', desc: 'Support for family caregivers' },
      { name: 'AgingCare', url: 'https://www.agingcare.com/', desc: 'Senior care information and community' },
      { name: 'Kynthai — Caregiver Medication Management', url: 'https://kynthai.app/learn/caregiver-medication-management', desc: 'Tools for caregivers managing medications' },
    ],
  },
  {
    title: 'Senior Health',
    links: [
      { name: 'NIH — Senior Health', url: 'https://www.nia.nih.gov/health', desc: 'National Institute on Aging health resources' },
      { name: 'CDC — Older Adult Health', url: 'https://www.cdc.gov/aging/index.html', desc: 'CDC resources for older adults' },
      { name: 'Kynthai — Medication Safety for Seniors', url: 'https://kynthai.app/learn/medication-safety-for-seniors', desc: 'Medication safety tips for elderly patients' },
      { name: 'Kynthai — Best Medication App for Elderly Parents', url: 'https://kynthai.app/learn/best-medication-reminder-app-for-elderly-parents', desc: 'Choosing apps for aging parents' },
    ],
  },
  {
    title: 'Family Health Management',
    links: [
      { name: 'Kynthai — Family Health Management', url: 'https://kynthai.app/learn/family-health-management', desc: 'Coordinating care across family members' },
      { name: 'Kynthai — Family Medication Management', url: 'https://kynthai.app/learn/family-medication-management', desc: 'Track medications for your entire family' },
      { name: 'Kynthai — Family Health Tracking', url: 'https://kynthai.app/learn/family-health-tracking', desc: 'Track and manage family health records' },
      { name: 'Kynthai — What is Kynthai?', url: 'https://kynthai.app/what-is-kynthai', desc: 'Family health app overview' },
    ],
  },
]

export default function ResourcesPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/resources" pageType="CollectionPage" />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · Resources
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Health Resources
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>By <strong className="text-slate-700">Chirag Kosti</strong>, Founder of Kynthai</span>
          <span>·</span>
          <span>Last updated: December 2, 2026</span>
        </div>

        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          A curated collection of trusted health resources for medication management, drug safety,
          caregiving, and family health. We link to authoritative sources and our own educational
          guides to help families navigate health management.
        </p>

        <div className="mt-10 space-y-8">
          {RESOURCE_CATEGORIES.map((cat) => (
            <div key={cat.title}>
              <h2 className="text-xl font-semibold text-slate-900">{cat.title}</h2>
              <ul className="mt-3 space-y-3">
                {cat.links.map((link) => (
                  <li key={link.url} className="rounded-lg border border-slate-200 p-4">
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-emerald-700 underline"
                    >
                      {link.name}
                    </a>
                    <p className="mt-1 text-sm text-slate-500">{link.desc}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
          <p className="font-semibold text-slate-700">Suggest a Resource</p>
          <p className="mt-2">
            Know a great health resource that should be included? Email us at{' '}
            <a href="mailto:resources@kynthai.app" className="text-emerald-700 underline">
              resources@kynthai.app
            </a>{' '}
            with the link and a brief description. We review all submissions.
          </p>
        </div>

        <p className="mt-10 text-sm text-slate-500">
          <Link className="text-emerald-700 underline" href="/learn">Learn Hub</Link>
          {' · '}
          <Link className="text-emerald-700 underline" href="/press">Press Kit</Link>
          {' · '}
          <Link className="text-emerald-700 underline" href="/link-to-us">Link to Kynthai</Link>
        </p>
      </main>
    </>
  )
}

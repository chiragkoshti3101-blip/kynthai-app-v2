import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

export interface BuyerGuideSection {
  heading: string
  body: string
  bullets?: string[]
}

export interface BuyerGuidePageProps {
  pathname: string
  title: string
  intro: string
  sections: BuyerGuideSection[]
  faq: { q: string; a: string }[]
  related: { href: string; label: string }[]
}

export function BuyerGuidePage({
  pathname,
  title,
  intro,
  sections,
  faq,
  related,
}: BuyerGuidePageProps) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
      <p className="text-sm font-medium text-emerald-600">
        <Link href="/">Kynthai</Link> · <Link href="/learn">Learn</Link>
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">
        By Chirag Kosti, Founder &amp; CEO of Kynthai LLC · Last updated: 2026-12-17
      </p>
      <p data-speakable className="mt-6 text-lg leading-relaxed text-slate-700">
        {intro}
      </p>

      {sections.map(section => (
        <section key={section.heading}>
          <h2 className="mt-10 text-xl font-semibold text-slate-900">{section.heading}</h2>
          <p className="mt-3 leading-relaxed text-slate-600">{section.body}</p>
          {section.bullets ? (
            <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">
              {section.bullets.map(item => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}

      <h2 className="mt-10 text-xl font-semibold text-slate-900">Common questions</h2>
      <div className="mt-4 space-y-2">
        {faq.map(entry => (
          <details key={entry.q} className="group border-b border-slate-200 pb-2">
            <summary className="cursor-pointer list-none py-4 text-base font-semibold text-slate-900 outline-none hover:underline [&::-webkit-details-marker]:hidden">
              {entry.q}
            </summary>
            <p className="pb-4 text-slate-600">{entry.a}</p>
          </details>
        ))}
      </div>

      <p className="mt-8 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-600">
        Kynthai is a medication-reminder and caregiver-coordination web app for US families. It is
        not a doctor, pharmacy or emergency service, does not diagnose or treat, and its AI
        features are in preview and give general information only. Confirm medication decisions
        with a doctor or pharmacist. New sign-in is temporarily paused while we prepare for
        launch.
      </p>

      <StructuredData
        includeSiteIdentity={false}
        pathname={pathname}
        pageType="Article"
        faqEntries={faq}
      />

      <p className="mt-8 text-sm text-slate-500">
        Related:{' '}
        {related.map((link, index) => (
          <span key={link.href}>
            {index > 0 ? ' · ' : ''}
            <Link className="text-emerald-700 underline" href={link.href}>
              {link.label}
            </Link>
          </span>
        ))}
      </p>
    </main>
  )
}

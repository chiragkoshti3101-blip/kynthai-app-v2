import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'
import {
  FAMILY_MONTHLY_LABEL,
  FAMILY_YEARLY_LABEL,
  PLUS_MONTHLY_LABEL,
  PLUS_YEARLY_LABEL,
} from '@/lib/currency'

export interface ComparisonRow {
  label: string
  kynthai: string
  competitor: string
}

export interface ComparisonPageProps {
  pathname: string
  competitorName: string
  title: string
  intro: string
  rows: ComparisonRow[]
  competitorWins: string[]
  kynthaiWins: string[]
  chooseKynthai: string
  chooseCompetitor: string
  faq: { q: string; a: string }[]
  sourceNote: string
  sourceUrl: string
  sourceLabel: string
}

export const KYNTHAI_PRICING_SUMMARY = `Free plan; Plus ${PLUS_MONTHLY_LABEL}/month or ${PLUS_YEARLY_LABEL}/year; Family Pro ${FAMILY_MONTHLY_LABEL}/month or ${FAMILY_YEARLY_LABEL}/year`

export function ComparisonPage({
  pathname,
  competitorName,
  title,
  intro,
  rows,
  competitorWins,
  kynthaiWins,
  chooseKynthai,
  chooseCompetitor,
  faq,
  sourceNote,
  sourceUrl,
  sourceLabel,
}: ComparisonPageProps) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
      <p className="text-sm font-medium text-emerald-600">
        <Link href="/">Kynthai</Link> · <Link href="/compare">Compare</Link> · {competitorName}
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">Last verified: 2026-12-17</p>
      <p data-speakable className="mt-6 text-lg leading-relaxed text-slate-700">
        {intro}
      </p>
      <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900">
        Kynthai is currently in coming-soon mode and new sign-in is temporarily paused while we
        prepare for launch. If you need an app you can start using today, weigh that availability
        honestly alongside the features below.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">Side by side</h2>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-300">
              <th className="py-3 pr-4 font-semibold text-slate-900"> </th>
              <th className="py-3 pr-4 font-semibold text-slate-900">Kynthai</th>
              <th className="py-3 font-semibold text-slate-900">{competitorName}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.label} className="border-b border-slate-200 align-top">
                <th scope="row" className="py-3 pr-4 font-medium text-slate-900">
                  {row.label}
                </th>
                <td className="py-3 pr-4 text-slate-600">{row.kynthai}</td>
                <td className="py-3 text-slate-600">{row.competitor}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">
        Where {competitorName} wins
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">
        {competitorWins.map(item => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h2 className="mt-8 text-xl font-semibold text-slate-900">Where Kynthai wins</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">
        {kynthaiWins.map(item => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h2 className="mt-8 text-xl font-semibold text-slate-900">Choose Kynthai if</h2>
      <p className="mt-3 leading-relaxed text-slate-600">{chooseKynthai}</p>
      <h2 className="mt-8 text-xl font-semibold text-slate-900">
        Choose {competitorName} if
      </h2>
      <p className="mt-3 leading-relaxed text-slate-600">{chooseCompetitor}</p>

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

      <p className="mt-8 text-sm leading-relaxed text-slate-500">
        {sourceNote}{' '}
        <a className="text-emerald-700 underline" href={sourceUrl}>
          {sourceLabel}
        </a>
        . {competitorName} is a trademark of its owner; Kynthai is not affiliated with it. Pricing
        and availability change, so confirm on the vendor&apos;s own site before deciding.
      </p>

      <StructuredData includeSiteIdentity={false} pathname={pathname} faqEntries={faq} />

      <p className="mt-8 text-sm text-slate-500">
        Next: <Link className="text-emerald-700 underline" href="/compare">all comparisons</Link>
        {' · '}
        <Link className="text-emerald-700 underline" href="/what-is-kynthai">
          what is Kynthai?
        </Link>
        {' · '}
        <Link className="text-emerald-700 underline" href="/pricing">
          Kynthai pricing
        </Link>
      </p>
    </main>
  )
}

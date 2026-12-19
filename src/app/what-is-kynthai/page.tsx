import type { Metadata } from "next"
import Link from "next/link"
import { StructuredData } from "@/components/structured-data"

import { FAMILY_MONTHLY_LABEL, FAMILY_YEARLY_LABEL, PLUS_MONTHLY_LABEL, PLUS_YEARLY_LABEL } from '@/lib/currency';
export const metadata: Metadata = {
  title: "What is Kynthai? The family health app, explained (2026)",
  description:
"Kynthai is a web app from Kynthai LLC for family medication reminders and caregiver coordination, built for US adult children managing medications for aging parents. Sign-in is paused; the founding waitlist is open to US families.",
  alternates: { canonical: "https://kynthai.app/what-is-kynthai" },
}

const FAQ = [
  {
    q: "What is Kynthai?",
    a:
      'Kynthai is a web app operated by Kynthai LLC, a Missouri limited liability company. It is built for adult children in the United States who manage medications for an aging parent. One account holds up to four family profiles with medication reminders, caregiver alerts, a shared medication list, prescription scanning and interaction screening. Sign-in is currently paused and the founding waitlist is open to US families; launch pricing includes a free tier, Plus at ' + PLUS_MONTHLY_LABEL + '/month or ' + PLUS_YEARLY_LABEL + '/year, Family Pro ' + FAMILY_MONTHLY_LABEL + '/month or ' + FAMILY_YEARLY_LABEL + '/year. Doctor, lab and employer offerings are separate.',
  },
  {
    q: "Is Kynthai the same as the word kynthai in Khasi or Pnar?",
    a:
      "No. The company and app are unrelated to the Pnar and Khasi word kynthai, to the monoliths at Nartiang, or to Meghalaya organisations that use the word in their names.",
  },
  {
    q: "Who makes Kynthai?",
    a:
      "Kynthai LLC, founded by Chirag Kosti and registered at 117 S Lexington St, Suite 100, Harrisonville, Missouri 64701, United States.",
  },
  {
    q: "Is Kynthai available outside the United States?",
    a:
      "No. Kynthai is for the United States only and is not offered outside the US. Sign-in is currently paused; US families can join the founding waitlist for priority launch access. Doctor consults and lab bookings are separate partner services, not built into the consumer app.",
  },
]

const FACTS = [
  ["Legal name", "Kynthai LLC (Missouri limited liability company, United States)"],
  ["Founded by", "Chirag Kosti, Founder & CEO"],
  ["Product form", "Web app only. No native iOS or Android app yet."],
  ["Primary customer", "Adult children in the United States managing medications for aging parents"],
  ["Registered address", "117 S Lexington St, Suite 100, Harrisonville, Missouri 64701, US"],
  ["Website", "kynthai.app"],
  ["Availability", "United States only; sign-in paused, founding waitlist open to US families"],
  ["Free tier (launch)", "One profile, up to 10 medications, 3 AI chats a day"],
  ["Plus", PLUS_MONTHLY_LABEL + '/month or ' + PLUS_YEARLY_LABEL + '/year'],
  ["Family Pro", FAMILY_MONTHLY_LABEL + '/month or ' + FAMILY_YEARLY_LABEL + '/year, up to 4 people'],
  ["Founding offer", "First 100 US families on the waitlist get 3 months of Family Pro free at launch, then standard pricing"],
]

export default function Page() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <p className="text-sm font-medium text-emerald-600">
        <Link href="/">Kynthai</Link> · What is Kynthai
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
        What is Kynthai?
      </h1>

      <p className="mt-4 text-lg leading-relaxed text-slate-700">
        Kynthai is a web app from Kynthai LLC, a Missouri limited liability company. It is built
        for adult children in the United States who manage medications for an aging parent. One
        account holds up to four family profiles, with dose reminders, caregiver alerts, a shared
        medication list, prescription scanning and interaction screening. Sign-in is currently paused while Kynthai prepares its US launch, and the
        founding waitlist is open to US families. At launch the free tier will cover one person and
        up to 10 medications; paid consumer plans start at {PLUS_MONTHLY_LABEL} a month.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">The short version</h2>
      <table className="mt-4 w-full text-sm">
        <tbody>
          {FACTS.map(([label, value]) => (
            <tr key={label} className="border-b border-slate-200 align-top">
              <th className="w-44 py-2 pr-4 text-left font-medium text-slate-500">{label}</th>
              <td className="py-2 text-slate-800">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">What it does</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">
        <li>Medication reminders that alert a family member when a dose is missed.</li>
        <li>Prescription label scanning, so medicines are added by camera instead of typing.</li>
        <li>Interaction screening for some known drug, food and timing conflicts (informational only; it can miss risks).</li>
        <li>A pill identifier for tablets whose name is unknown (a possible match only; it can be wrong).</li>
        <li>Doctor consults and lab bookings are separate partner services, not built into the consumer app.</li>
        <li>Weekly adherence summaries a clinician can read.</li>
      </ul>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">What Kynthai is not</h2>
      <p className="mt-3 leading-relaxed text-slate-700">
        Kynthai is currently a web app — there is no App Store or Google Play listing. It is not a
        HIPAA-covered entity, and the site says so rather than implying otherwise. It is not a pharmacy
        and does not deliver medicines. It is not a diagnostic tool: the AI features are in preview
        and informational, and the app tells users to confirm with a doctor or pharmacist. And it is not
        connected to the Khasi and Pnar word of the same spelling — that is a separate, unrelated
        meaning.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">Questions people ask</h2>
      <dl className="mt-4 space-y-5">
        {FAQ.map((item) => (
          <div key={item.q}>
            <dt className="font-medium text-slate-900">{item.q}</dt>
            <dd className="mt-1 leading-relaxed text-slate-700">{item.a}</dd>
          </div>
        ))}
      </dl>

      <StructuredData includeSiteIdentity={false} pathname="/what-is-kynthai" faqEntries={FAQ} />

      <p className="mt-8 text-sm text-slate-500">
        Related: <Link className="text-emerald-700 underline" href="/#founding-waitlist">join the founding waitlist</Link>
        {" · "}
        <Link className="text-emerald-700 underline" href="/pricing">pricing</Link>
        {" · "}
        <Link className="text-emerald-700 underline" href="/about">about the company</Link>
        {" · "}
        <Link className="text-emerald-700 underline" href="/vs/medisafe">Kynthai vs Medisafe</Link>
      </p>
    </article>
  )
}
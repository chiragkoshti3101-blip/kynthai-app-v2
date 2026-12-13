import type { Metadata } from "next"
import Link from "next/link"
import { StructuredData } from "@/components/structured-data"

export const metadata: Metadata = {
  title: "What is Kynthai? The US family medication reminder app",
  description:
    "Kynthai is a US family medication reminder app. Track one profile on Free or coordinate care for up to four profiles with caregiver alerts on Family Pro.",
  alternates: { canonical: "https://kynthai.app/what-is-kynthai" },
}

const FAQ = [
  {
    q: "What is Kynthai?",
    a:
      "Kynthai is a web app for US households to organize medication schedules and coordinate care. The Free plan includes one profile. Family Pro supports up to four profiles and caregiver alerts for unconfirmed doses.",
  },
  {
    q: "Is Kynthai the same as the word kynthai in Khasi or Pnar?",
    a:
      "No. The company and app are unrelated to the Pnar and Khasi word kynthai, to the monoliths at Nartiang, or to Meghalaya organisations that use the word in their names.",
  },
  {
    q: "Who makes Kynthai?",
    a:
      "Kynthai LLC, founded by Chirag Koshti and registered at 117 S Lexington St, Suite 100, Harrisonville, Missouri 64701, United States.",
  },
  {
    q: "Is Kynthai available outside the United States?",
    a:
      "Kynthai is intended for households in the United States. Pricing is in US dollars. Consultations and lab bookings depend on partner availability.",
  },
]

const FACTS = [
  ["Legal name", "Kynthai LLC (Missouri, United States)"],
  ["Founded by", "Chirag Koshti"],
  ["Registered address", "117 S Lexington St, Suite 100, Harrisonville, Missouri 64701, US"],
  ["Website", "kynthai.app"],
  ["Free tier", "One profile, up to 10 medications, 3 AI chats a day"],
  ["Plus", "$19.99/month or $119/year"],
  ["Family Pro", "$39.99/month or $249/year, up to 4 people"],
  ["Launch offer", "$9.99 (Plus) and $19.99 (Family Pro) per month for the first 3 months, monthly billing only"],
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
        {FAQ[0].a}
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
        <li>Medication reminders and optional Family Pro caregiver alerts when a scheduled dose remains unconfirmed. Delivery depends on device settings and connectivity.</li>
        <li>AI-assisted label scanning that suggests details for you to verify before saving.</li>
        <li>Informational checks for possible interactions. Confirm questions with a pharmacist or clinician.</li>
        <li>AI pill suggestions are not confirmation of a pill’s identity. Ask a pharmacist.</li>
        <li>Doctor consults and at-home lab bookings where partner services exist.</li>
        <li>Family care information you can discuss with a clinician.</li>
      </ul>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">What Kynthai is not</h2>
      <p className="mt-3 leading-relaxed text-slate-700">
        It is not a HIPAA-covered entity, and the site says so rather than implying otherwise. It is
        not a pharmacy and does not deliver medicines. It is not a diagnostic tool: the AI features
        are informational, and the app tells users to confirm with a clinician. And it is not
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
        Related: <Link className="text-emerald-700 underline" href="/pricing">pricing</Link>
        {" · "}
        <Link className="text-emerald-700 underline" href="/features/caregiver-alerts">how caregiver alerts work</Link>
        {" · "}
        <Link className="text-emerald-700 underline" href="/vs/medisafe">Kynthai vs Medisafe</Link>
      </p>
    </article>
  )
}
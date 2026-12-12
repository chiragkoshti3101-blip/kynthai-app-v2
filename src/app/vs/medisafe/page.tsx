import type { Metadata } from "next"
import Link from "next/link"
import { StructuredData } from "@/components/structured-data"

export const metadata: Metadata = {
  title: "Kynthai vs Medisafe: which medication app fits your family",
  description:
    "A factual comparison: Medisafe suits one person managing their own medicines, while Kynthai is built for a family coordinating care for up to four members.",
  alternates: { canonical: "https://kynthai.app/vs/medisafe" },
  openGraph: {
    title: "Kynthai vs Medisafe",
    description:
      "Medisafe for one person managing their own medicines. Kynthai for a family coordinating care for up to four members.",
    url: "https://kynthai.app/vs/medisafe",
    // A local openGraph replaces the layout default wholesale, so images must
    // be repeated here or this page renders with no og:image at all.
    images: [
      { url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai vs Medisafe' },
    ],
  },
}

const ROWS: { label: string; kynthai: string; medisafe: string }[] = [
  {
    label: "Primary user",
    kynthai: "The family member who coordinates care for others",
    medisafe: "One person managing their own medicines",
  },
  {
    label: "Profiles in one account",
    kynthai: "Up to 4 (Family Pro)",
    medisafe: "One profile per account",
  },
  {
    label: "Caregiver alerts",
    kynthai: "Caretaker dashboard and missed-dose escalation across the family",
    medisafe: "Caregiver alerts through its Medfriend feature",
  },
  {
    label: "Drug and food interaction checks",
    kynthai: "Yes",
    medisafe: "Yes",
  },
  {
    label: "Prescription scanning",
    kynthai: "Yes",
    medisafe: "Yes",
  },
  {
    label: "Doctor video consults in the same account",
    kynthai: "Yes, where partner clinicians are available",
    medisafe: "No",
  },
  {
    label: "Lab test booking",
    kynthai: "Yes, where partner labs are available",
    medisafe: "No",
  },
  {
    label: "Platforms",
    kynthai: "Web app plus Android build",
    medisafe: "iOS and Android apps",
  },
  {
    label: "Free tier",
    kynthai: "1 profile, up to 10 medicines, 3 AI chats per day",
    medisafe: "Free tier with an optional premium subscription",
  },
  {
    label: "Paid plans (USD)",
    kynthai: "Plus $19.99/month or $119/year; Family Pro $39.99/month or $249/year",
    medisafe: "Premium subscription, priced in the app store",
  },
]

const FAQ = [
  {
    q: "Is Kynthai better than Medisafe?",
    a: "Neither is better in general. Medisafe is a strong choice for one person managing their own medicines. Kynthai is the better fit when an adult child coordinates care for a parent across several profiles, because the caretaker dashboard, missed-dose escalation and shared records are the core product.",
  },
  {
    q: "Does Medisafe support caregivers?",
    a: "Yes. Medisafe offers caregiver alerts through its Medfriend feature. The difference is scope: Medisafe connects a helper to one person, while Kynthai manages up to four member profiles in one account with a single caregiver dashboard.",
  },
  {
    q: "Can I use both apps?",
    a: "Yes, but running two reminder schedules for the same medicines creates conflicting alerts. Pick one source of truth for the medication list and use the other only for features the first does not cover.",
  },
]

export default function VsMedisafePage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
      <p className="text-sm font-medium text-emerald-600">
        <Link href="/">Kynthai</Link> · Compare · Medisafe
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
        Kynthai vs Medisafe
      </h1>
      <p className="mt-2 text-sm text-slate-500">Last verified: 2026-12-01</p>

      <p className="mt-6 text-lg leading-relaxed text-slate-700">
        Medisafe is the better choice for one person managing their own medicines. Kynthai is the
        better choice when an adult child is coordinating care for a parent, because the family
        dashboard, caretaker escalation and in-app consults are the product rather than an add-on.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">Side by side</h2>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-300">
              <th className="py-3 pr-4 font-semibold text-slate-900"> </th>
              <th className="py-3 pr-4 font-semibold text-slate-900">Kynthai</th>
              <th className="py-3 font-semibold text-slate-900">Medisafe</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.label} className="border-b border-slate-200 align-top">
                <th scope="row" className="py-3 pr-4 font-medium text-slate-900">
                  {row.label}
                </th>
                <td className="py-3 pr-4 text-slate-600">{row.kynthai}</td>
                <td className="py-3 text-slate-600">{row.medisafe}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">Where Medisafe wins</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">
        <li>It has a longer track record and a larger install base, which helps if store reviews are your main reassurance.</li>
        <li>It is a focused single-user experience, with no family setup to configure first.</li>
        <li>It ships native iOS and Android apps; Kynthai currently offers the web app plus an Android build.</li>
      </ul>

      <h2 className="mt-8 text-xl font-semibold text-slate-900">Where Kynthai wins</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">
        <li>The caretaker is a first-class user: they receive the missed-dose alert and can see the adherence history.</li>
        <li>Consults and lab bookings sit in the same account as the medication list, so the clinician sees the actual regimen.</li>
        <li>Four profiles in one subscription means a couple managing two parents does not buy four plans.</li>
      </ul>

      <h2 className="mt-8 text-xl font-semibold text-slate-900">Choose Kynthai if</h2>
      <p className="mt-3 leading-relaxed text-slate-600">
        You are the person who gets the phone call when a dose is missed, and you want the app to
        tell you before the call happens.
      </p>

      <h2 className="mt-8 text-xl font-semibold text-slate-900">Choose Medisafe if</h2>
      <p className="mt-3 leading-relaxed text-slate-600">
        You are managing your own medicines, you want a native iOS app, and you do not need anyone
        else in the account.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">Common questions</h2>
      <div className="mt-4 space-y-2">
        {FAQ.map((entry) => (
          <details key={entry.q} className="group border-b border-slate-200 pb-2">
            <summary className="cursor-pointer list-none py-4 text-base font-semibold text-slate-900 outline-none hover:underline [&::-webkit-details-marker]:hidden">
              {entry.q}
            </summary>
            <p className="pb-4 text-slate-600">{entry.a}</p>
          </details>
        ))}
      </div>

      <p className="mt-8 text-sm leading-relaxed text-slate-500">
        Details for Medisafe are drawn from its public product pages and app store listing, checked
        on 2026-12-01. Medisafe is a trademark of its owner; Kynthai is not affiliated with it.
        Pricing and availability change, so confirm on the vendor&apos;s own site before deciding.
      </p>

      <StructuredData
        includeSiteIdentity={false}
        pathname="/vs/medisafe"
        faqEntries={FAQ}
      />

      <p className="mt-8 text-sm text-slate-500">
        Next: <Link className="text-emerald-700 underline" href="/pricing">Kynthai pricing</Link>
        {" · "}
        <Link className="text-emerald-700 underline" href="/features">features</Link>
        {" · "}
        <Link className="text-emerald-700 underline" href="/learn/medication-reminders">how reminders work</Link>
      </p>
    </main>
  )
}

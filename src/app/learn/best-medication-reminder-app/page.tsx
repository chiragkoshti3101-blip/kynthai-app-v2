import type { Metadata } from "next"
import Link from "next/link"
import { StructuredData } from "@/components/structured-data"

import { FAMILY_MONTHLY_LABEL, FAMILY_YEARLY_LABEL, PLUS_MONTHLY_LABEL, PLUS_YEARLY_LABEL } from '@/lib/currency';
export const metadata: Metadata = {
  title: "Best medication reminder app (2026): 4 apps compared honestly",
  description:
    "The best medication reminder app depends on who you are reminding. For families managing several people, Kynthai fits best; for one adult, Medisafe is the most established; MyTherapy is the strongest free option. Compared on reminders, caregiver access, and price.",
  alternates: { canonical: "https://kynthai.app/learn/best-medication-reminder-app" },
}

const FAQ = [
  {
    q: "What is the best medication reminder app?",
    a:
      "For one adult managing their own prescriptions, Medisafe is the most established choice and its free tier is usable. For someone coordinating care for parents or children, Kynthai fits best because one account covers up to four people with shared adherence and caregiver alerts. MyTherapy is the strongest free single-person option.",
  },
  {
    q: "What is the best free medication reminder app?",
    a:
      "MyTherapy is free with no paid tier gating the core reminder and health diary. Medisafe and CareClinic also have free tiers, but several features sit behind a subscription. Kynthai is free for one profile with up to 10 medications and 3 AI chats a day.",
  },
  {
    q: "Is there an app that reminds both me and a family member?",
    a:
      "Yes. Kynthai is built for this: one account holds up to four member profiles, and a caretaker can see whether a dose was taken rather than only whether an alarm fired. Medisafe and MyTherapy are designed around a single person, so a family member has to use a separate account.",
  },
  {
    q: "Do medication reminder apps work when the phone is locked?",
    a:
      "They can, but it depends on the app and the phone settings. Android and iOS both throttle background alarms, so the reliable pattern is a notification that survives battery optimisation plus an in-app list of missed doses. Check that the app shows a missed-dose history, not just a scheduled alarm.",
  },
  {
    q: "How much do medication reminder apps cost?",
    a:
      'Most are join the founding waitlist. Kynthai Plus is ' + PLUS_MONTHLY_LABEL + ' per month or ' + PLUS_YEARLY_LABEL + ' per year, and Family Pro is ' + FAMILY_MONTHLY_LABEL + ' per month or ' + FAMILY_YEARLY_LABEL + ' per year for up to four people. Medisafe, MyTherapy and CareClinic each publish their own pricing, and every one of them changes it, so confirm on the vendor page before you buy.',
  },
  {
    q: "Which app is best for elderly parents?",
    a:
      "Look for caregiver visibility first and large text second. The app must show you a missed dose without you calling to ask. Kynthai and Medisafe both offer a family or caregiver view; MyTherapy is simpler but single-person. See the full comparison for elderly parents on this site.",
  },
]

const PICKS = [
  {
    best: "Families managing 2-4 people",
    app: "Kynthai",
    why:
      'One account, up to four member profiles, shared adherence and caretaker alerts. AI label scan fills in a prescription instead of typing it. Free for one profile; Plus ' + PLUS_MONTHLY_LABEL + '/month or ' + PLUS_YEARLY_LABEL + '/year.',
    href: "/what-is-kynthai",
  },
  {
    best: "One adult, established app",
    app: "Medisafe",
    why:
      "The largest user base in this category and the simplest reminder flow. Free tier is usable; extra features sit behind a premium plan.",
    href: "/vs/medisafe",
  },
  {
    best: "Free, with a health diary",
    app: "MyTherapy",
    why:
      "Genuinely free for reminders plus a mood and symptom journal. Built around one person, so a family needs separate accounts.",
    href: "#comparison",
  },
  {
    best: "Condition logging",
    app: "CareClinic",
    why:
      "Stronger on tracking blood pressure, symptoms and appointments than on family coordination. Useful when the log matters more than the alert.",
    href: "#comparison",
  },
]

const ROWS = [
  ["Kynthai", "Up to 4 people", "Yes, caretaker view", "1 profile, 10 medications, 3 AI chats/day", PLUS_MONTHLY_LABEL + '/month'],
  ["Medisafe", "One person", "Limited", "Yes, with premium upsell", "Vendor pricing"],
  ["MyTherapy", "One person", "No", "Yes, fully free", "Free"],
  ["CareClinic", "One person", "No", "Yes, with paid plans", "Vendor pricing"],
]

export default function Page() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-12 text-slate-800">
      <StructuredData includeSiteIdentity={false} pathname="/learn/best-medication-reminder-app" pageType="Article" faqEntries={FAQ} />
      <p className="text-xs uppercase tracking-wide text-emerald-700">Buying guide</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Best medication reminder app (2026)</h1>
      <p className="mt-2 text-xs text-slate-500">Last updated 2 December 2026. Vendor pages checked the same day.</p>

      <div className="mt-6 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5">
        <p className="text-sm leading-relaxed">
          The best medication reminder app is the one that matches who you are reminding. For one adult
          managing their own prescriptions, Medisafe is the most established choice. For someone
          coordinating care for parents or children, Kynthai fits best: one account covers up to four
          people with shared adherence and caregiver alerts. MyTherapy is the strongest free
          single-person option.
        </p>
      </div>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">Quick picks</h2>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="py-2 pr-4 font-medium">Best for</th>
              <th className="py-2 pr-4 font-medium">App</th>
              <th className="py-2 font-medium">Why</th>
            </tr>
          </thead>
          <tbody>
            {PICKS.map((p) => (
              <tr key={p.app} className="border-t border-slate-100 align-top">
                <td className="py-3 pr-4 font-medium">{p.best}</td>
                <td className="py-3 pr-4">
                  <Link className="text-emerald-700 underline" href={p.href}>{p.app}</Link>
                </td>
                <td className="py-3 text-slate-600">{p.why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">Pill reminder, medicine reminder, medication reminder</h2>
      <p className="mt-3 text-sm leading-relaxed text-slate-700">
        People search for the same product under three names: medication reminder app, medicine reminder
        app and pill reminder app. They mean one thing — software that tells you when to take a dose and
        records whether you did. The ranking above applies to all three terms; nothing about the app
        changes with the wording.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">How we picked</h2>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">
        Five things decide whether a reminder app survives real life, and we weighted them in this order:
      </p>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-700">
        <li><strong>Does the alert arrive?</strong> A missed-dose history matters more than a scheduled alarm, because phones throttle background alerts.</li>
        <li><strong>Who can see it?</strong> If a family member manages the medicines, caregiver visibility is the product, not a feature.</li>
        <li><strong>How much typing?</strong> Scanning a label beats entering a drug name, a dose and four times of day by hand.</li>
        <li><strong>Is the free tier honest?</strong> A free tier that hides reminders is a trial, not a free plan.</li>
        <li><strong>Can you leave?</strong> Exporting a medication list should not require a support ticket.</li>
      </ol>

      <h2 id="comparison" className="mt-10 text-xl font-semibold text-slate-900">Comparison</h2>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="py-2 pr-4 font-medium">App</th>
              <th className="py-2 pr-4 font-medium">People per account</th>
              <th className="py-2 pr-4 font-medium">Caregiver view</th>
              <th className="py-2 pr-4 font-medium">Free tier</th>
              <th className="py-2 font-medium">Paid from</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r[0]} className="border-t border-slate-100 align-top">
                {r.map((cell, i) => (
                  <td key={i} className={i === 0 ? "py-3 pr-4 font-medium" : "py-3 pr-4 text-slate-600"}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-500">Prices shown are Kynthai list prices. Competitor pricing changes; check the vendor page.</p>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">If you are managing a parent’s medicines</h2>
      <p className="mt-3 text-sm leading-relaxed text-slate-700">
        Choose the app that tells you a dose was missed without a phone call. That requires a caretaker
        view, not a shared password. Kynthai is built around this case: up to four member profiles, a
        caretaker dashboard showing adherence, and alerts when a dose is skipped. Medisafe offers a
        family view on its premium plans; MyTherapy is single-person, so you would need two accounts.
      </p>

      <h2 className="mt-8 text-xl font-semibold text-slate-900">If you are one adult with your own prescriptions</h2>
      <p className="mt-3 text-sm leading-relaxed text-slate-700">
        Simplicity wins. Medisafe and MyTherapy both do the core job well, and MyTherapy does it free.
        The reason to pick anything else is scanning: entering six medicines by hand is where people give
        up. Kynthai’s free tier covers one profile, ten medications and three AI chats a day, which is
        enough to test whether label scanning saves you time.
      </p>

      <h2 className="mt-8 text-xl font-semibold text-slate-900">If you are setting up care for a household</h2>
      <p className="mt-3 text-sm leading-relaxed text-slate-700">
        Two adults and two children is the case most apps fail. Each person needs their own list, and one
        person needs to see all of them. Kynthai Family Pro covers four people for {FAMILY_MONTHLY_LABEL} a month or {FAMILY_YEARLY_LABEL} a
        year. Below that, expect to run two separate accounts and reconcile them yourself.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">What to check before you install</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-700">
        <li>Open the app, add one medicine, and wait for the first alert with the phone locked.</li>
        <li>Find the missed-dose history. If it does not exist, the app cannot prove adherence.</li>
        <li>Check who can join the account and what they can see.</li>
        <li>Confirm the price on the vendor page, not in a review from last year.</li>
        <li>Export your list once, before you need it.</li>
      </ul>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">Frequently asked questions</h2>
      <div className="mt-4 space-y-5">
        {FAQ.map((f) => (
          <div key={f.q}>
            <h3 className="text-base font-semibold text-slate-900">{f.q}</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm">
        <p className="font-semibold text-slate-900">Related</p>
        <ul className="mt-2 space-y-1">
          <li><Link className="text-emerald-700 underline" href="/learn/best-medication-reminder-app-for-elderly-parents">Best medication reminder app for elderly parents</Link></li>
          <li><Link className="text-emerald-700 underline" href="/learn/when-a-parent-refuses-medication">When a parent refuses medication</Link></li>
          <li><Link className="text-emerald-700 underline" href="/learn/sharing-medication-care-with-siblings">Sharing medication care with siblings</Link></li>
          <li><Link className="text-emerald-700 underline" href="/vs/medisafe">Kynthai vs Medisafe</Link></li>
          <li><Link className="text-emerald-700 underline" href="/learn/medication-reminders">How medication reminders improve adherence</Link></li>
          <li><Link className="text-emerald-700 underline" href="/what-is-kynthai">What is Kynthai?</Link></li>
        </ul>
      </div>
    </main>
  )
}

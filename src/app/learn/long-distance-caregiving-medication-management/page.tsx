import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

const FAQS = [
  {
    q: 'How can I manage my parents’ medications from another state?',
    a: 'Start with a current medication list confirmed against prescription labels and the prescribing clinician’s instructions. Agree who updates the list, who helps with reminders, and how the family will communicate when something changes. A family medication app can help organize schedules, but it cannot confirm that a dose was swallowed or replace direct check-ins.',
  },
  {
    q: 'Can Kynthai help siblings coordinate medication routines?',
    a: 'Kynthai supports family profiles and role-based caregiver coordination. Family Pro supports up to four profiles and the caregiver dashboard with missed-dose escalation. Check the current plan and device requirements before relying on notifications.',
  },
  {
    q: 'Are caregiver alerts included in Kynthai Free?',
    a: 'No. The Free plan includes one member profile and medication reminders. Caregiver dashboard and missed-dose escalation are listed for Family Pro. Closed-app caregiver push notifications are unavailable on the web version and require the native Android build.',
  },
  {
    q: 'Does a missed-dose alert prove that a medication was not taken?',
    a: 'No. An alert means the dose was not confirmed in the app within the configured window. Call or message the person or on-site caregiver to verify what happened. Do not take an extra dose based only on an app status.',
  },
  {
    q: 'Can a medication app replace a caregiver or clinician?',
    a: 'No. Reminder and coordination tools support organization only. Medication instructions and changes must come from the prescriber or pharmacist, and emergencies require local emergency services.',
  },
]

export const metadata: Metadata = {
  title: 'How to Manage Your Parents’ Medications From a Distance | Kynthai',
  description:
    'A practical long-distance caregiving checklist for organizing an aging parent’s medication list, family roles, reminders, privacy, and follow-up across locations.',
  alternates: {
    canonical: 'https://kynthai.app/learn/long-distance-caregiving-medication-management',
  },
  openGraph: {
    title: 'Managing Your Parents’ Medications From a Distance',
    description:
      'A practical checklist for adult children and siblings coordinating medication routines across locations.',
    url: 'https://kynthai.app/learn/long-distance-caregiving-medication-management',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Long-distance family medication coordination' }],
    type: 'article',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Managing Your Parents’ Medications From a Distance',
    description: 'A practical checklist for long-distance family caregivers.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

export default function LongDistanceCaregivingMedicationManagementPage() {
  return (
    <>
      <StructuredData
        includeSiteIdentity={false}
        pathname="/learn/long-distance-caregiving-medication-management"
        pageType="Article"
        faqEntries={FAQS}
      />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/learn">Learn</Link> · Long-distance caregiving
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Managing Your Parents’ Medications From a Distance
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>By <strong className="text-slate-700">Kynthai Editorial Team</strong></span>
          <span>·</span>
          <span>Practical caregiving guide</span>
        </div>
        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          When you live in another city or state, helping a parent keep medication routines organized
          takes more than setting an alarm. The family needs one current list, clear responsibilities,
          a reliable way to check in, and a plan for what to do when information is missing.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">1. Build one verified medication list</h2>
        <p className="mt-4 leading-relaxed text-slate-600">
          With your parent’s permission, gather the current prescription containers and the latest
          instructions from their prescriber or pharmacist. Record the medicine name, strength, the
          prescribed schedule, the reason it is taken if the person wishes to include it, and the
          pharmacy or clinician to contact with questions. Include over-the-counter medicines and
          supplements when the clinician asks for them. Do not guess from an old bottle or change a
          dose to make the schedule easier.
        </p>
        <p className="mt-4 leading-relaxed text-slate-600">
          Ask the pharmacist or prescriber to reconcile the list after hospital discharge, a new
          prescription, or any medication change. Keep the date of the last review visible so family
          members know whether they are looking at a current record.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">2. Give every helper a clear role</h2>
        <p className="mt-4 leading-relaxed text-slate-600">
          Decide who is responsible for updating the medication list, who helps with daily reminders,
          who checks refill supplies, and who contacts the clinician when a question comes up. Avoid
          having several relatives independently edit schedules. Share only the information each
          helper needs, and get your parent’s agreement before inviting someone into a care account.
        </p>
        <ul className="mt-4 list-disc space-y-2 pl-6 text-slate-600">
          <li>Name one person to confirm changes against the prescriber’s instructions.</li>
          <li>Agree how the on-site helper reports a dose that was delayed, refused, or uncertain.</li>
          <li>Set a regular check-in so unanswered notifications do not become the only source of truth.</li>
          <li>Review access when a helper’s responsibilities change.</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">3. Treat reminders as prompts, not proof</h2>
        <p className="mt-4 leading-relaxed text-slate-600">
          A reminder can prompt someone to follow their prescribed routine. An app status usually
          records what a person or caregiver entered; it does not independently verify that medicine
          was taken. If a dose is unconfirmed, contact the person or the helper who is present before
          drawing conclusions. Never advise someone to repeat or skip a dose based only on an app
          notification—ask the pharmacist or prescriber what to do.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">4. Make a backup communication plan</h2>
        <p className="mt-4 leading-relaxed text-slate-600">
          Decide who gets contacted if the primary helper is unavailable, a phone is offline, or a
          notification is not delivered. Keep important phone numbers accessible outside the app.
          Reminder delivery can depend on device permissions, battery settings, connectivity, and
          whether the relevant app or native notification capability is available. Do not use a
          consumer reminder app as an emergency monitoring service.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">5. Protect your parent’s privacy</h2>
        <p className="mt-4 leading-relaxed text-slate-600">
          Ask before sharing health information with relatives or paid helpers. Use individual
          accounts and role-based permissions where available instead of sharing one password.
          Review who can see medication details, remove access when it is no longer needed, and avoid
          sending prescription photos or health records through public social channels.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">How Kynthai fits into this workflow</h2>
        <p className="mt-4 leading-relaxed text-slate-600">
          Kynthai provides medication reminders and family health profiles. Its Family Pro plan
          lists up to four member profiles, a caregiver dashboard, and missed-dose escalation.
          Caregiver escalation is not part of the Free plan. Closed-app caregiver push notifications
          are unavailable on the web version and require the native Android build. Notification
          delivery depends on device settings and connectivity, so families should keep a direct
          check-in plan as well.
        </p>
        <p className="mt-4 leading-relaxed text-slate-600">
          See the <Link className="text-emerald-700 underline" href="/features/caregiver-alerts">caregiver alert feature details</Link>
          {' '}and <Link className="text-emerald-700 underline" href="/pricing">current plan limits</Link>
          {' '}before deciding whether it fits your family’s needs.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Further reading</h2>
        <ul className="mt-4 list-disc space-y-2 pl-6 text-slate-600">
          <li><a className="text-emerald-700 underline" href="https://www.nia.nih.gov/health/long-distance-caregiving/getting-started-long-distance-caregiving" target="_blank" rel="noopener noreferrer">National Institute on Aging: Getting Started With Long-Distance Caregiving</a></li>
          <li><Link className="text-emerald-700 underline" href="/learn/sharing-medication-care-with-siblings">Sharing medication care with siblings</Link></li>
          <li><Link className="text-emerald-700 underline" href="/learn/medication-safety-for-seniors">Medication safety for seniors</Link></li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Frequently asked questions</h2>
        {FAQS.map((item) => (
          <section key={item.q} className="mt-6">
            <h3 className="text-lg font-semibold text-slate-900">{item.q}</h3>
            <p className="mt-2 leading-relaxed text-slate-600">{item.a}</p>
          </section>
        ))}

        <p className="mt-10 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-600">
          <strong>Important:</strong> This guide is for organization and education, not medical advice.
          Follow the prescriber’s or pharmacist’s instructions for every medication decision. In an
          emergency, contact local emergency services.
        </p>
      </main>
    </>
  )
}

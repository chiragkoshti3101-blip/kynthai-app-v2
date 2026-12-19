import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

import { FAMILY_MONTHLY_LABEL, PLUS_MONTHLY_LABEL } from '@/lib/currency';
const FAQS = [
  { q: 'Is there a free medication reminder app with caregiver alerts?', a: 'Kynthai free tier includes smart medication reminders with snooze, drug interaction checking, and adherence tracking for 1 member. Missed-dose alerts to 1 caregiver are included free; Family Pro adds unlimited caregivers. No credit card required to start free.' },
  { q: 'What features does Kynthai free plan include?', a: 'The free plan includes 1 member profile, up to 10 medications, 3 AI chats per day, smart reminders with snooze and streaks, and drug interaction checks. No credit card required.' },
  { q: 'What is the best free pill reminder app with family sharing?', a: 'Kynthai free tier supports 1 member with up to 10 medications, reminders with snooze, and drug interaction checking. Family sharing for up to 4 members with caregiver alerts is Family Pro.' },
  { q: 'Can I use a medication reminder app for multiple family members for free?', a: 'Kynthai free plan supports 1 member profile. For up to 4 family members with shared caregiver dashboards, the Family Pro plan (' + FAMILY_MONTHLY_LABEL + '/month) is available. Founding families on the waitlist get 3 months of Family Pro free at launch.' },
  { q: 'Are free medication reminder apps effective?', a: 'Yes. Free medication reminder apps like Kynthai provide smart notifications and adherence tracking that significantly improve medication adherence compared to phone alarms or pill organizers alone.' },
  { q: 'Do free medication reminder apps have ads?', a: 'Kynthai free plan does not include ads. The free tier is supported by paid plan upgrades. All core medication reminder and safety features are available without ads.' },
]

export const metadata: Metadata = {
  title: 'Free Medication Reminder App — Kynthai',
  description:
    'Free medication reminder app with smart reminders, snooze, and drug interaction checking for up to 10 medications. Missed-dose alert to 1 caregiver is included free. No credit card required.',
  alternates: { canonical: 'https://kynthai.app/learn/free-medication-reminder-app' },
  openGraph: {
    title: 'Free Medication Reminder App',
    description: 'Free medication reminder app with smart reminders and drug interaction checking. Missed-dose alert to 1 caregiver included free.',
    url: 'https://kynthai.app/learn/free-medication-reminder-app',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Free Medication Reminder App' }],
    type: 'article',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Free Medication Reminder App',
    description: 'Free medication reminder app with smart reminders. Missed-dose alert to 1 caregiver included free.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

export default function FreeMedicationReminderAppPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/learn/free-medication-reminder-app" pageType="Article" faqEntries={FAQS} />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/learn">Learn</Link> · Free Medication Reminder App
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Free Medication Reminder App
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>By <strong className="text-slate-700">Chirag Kosti</strong>, Founder of Kynthai</span>
          <span>·</span>
          <span>Last updated: December 19, 2026</span>
        </div>

        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          Finding a free medication reminder app that actually works — with smart reminders, drug
          interaction checking, and no ads — can be challenging. This guide covers what to look for
          in a free medication reminder app and why Kynthai's launch pricing includes a free tier for families. Sign-in is currently paused; US families can join the founding waitlist for priority launch access.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">What Makes a Good Free Medication Reminder App?</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Not all free medication reminder apps are equal. Many limit core features, show ads, or
          lack caregiver support. Look for these features in a free app:
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li><strong>Smart reminders</strong> — Push notifications with snooze, not just basic alarms</li>
          <li><strong>Caregiver alerts</strong> — Notifications to family members when doses are missed</li>
          <li><strong>Drug interaction checking</strong> — Automatic safety checks when adding medications</li>
          <li><strong>Adherence tracking</strong> — History of taken and missed doses</li>
          <li><strong>No ads</strong> — Ad-free experience for health-critical notifications</li>
          <li><strong>No credit card required</strong> — True free tier without payment information</li>
          <li><strong>Multiple medications</strong> — Support for complex medication regimens</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Kynthai Free Plan Features at Launch</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          At launch, Kynthai's free tier will include all essential medication management features:
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li><strong>1 member profile</strong> — Manage your own medications</li>
          <li><strong>Up to 10 medications</strong> — Enough for most individual regimens</li>
          <li><strong>3 AI chats per day</strong> — Ask health questions about your medications</li>
          <li><strong>Smart reminders</strong> — Snooze and streaks</li>
          <li><strong>Drug interaction checks</strong> — Automatic safety screening</li>
          <li><strong>Adherence tracking</strong> — Today&apos;s doses and history (weekly summary on Plus)</li>
          <li><strong>No ads</strong> — Clean, distraction-free experience</li>
          <li><strong>No payment today</strong> — Sign-in is paused; join the founding waitlist for priority launch access</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Pill Reminder App with Family Sharing</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          For families managing medications for multiple members, Kynthai offers family sharing features:
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li><strong>Up to 4 member profiles</strong> — Parents, kids, elders in one account (Family Pro plan)</li>
          <li><strong>Caregiver dashboard</strong> — Monitor all family members medications from one view</li>
          <li><strong>Missed-dose escalation</strong> — Alerts escalate from patient to caregiver to emergency contact</li>
          <li><strong>Shared lab reports</strong> — Keep all family health records in one place</li>
          <li><strong>Remote monitoring</strong> — Caregivers can track adherence even from a distance</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Medication Reminder App Comparison: Free vs Paid</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="text-left py-2 pr-4 font-semibold text-slate-800">Feature</th>
                <th className="text-left py-2 pr-4 font-semibold text-slate-800">Free</th>
                <th className="text-left py-2 font-semibold text-slate-800">Plus ({PLUS_MONTHLY_LABEL}/mo)</th>
              </tr>
            </thead>
            <tbody className="text-slate-600">
              <tr className="border-b border-slate-100"><td className="py-2 pr-4">Members</td><td className="py-2 pr-4">1</td><td className="py-2">1 (unlimited meds)</td></tr>
              <tr className="border-b border-slate-100"><td className="py-2 pr-4">Medications</td><td className="py-2 pr-4">Up to 10</td><td className="py-2">Unlimited</td></tr>
              <tr className="border-b border-slate-100"><td className="py-2 pr-4">AI Health Chat</td><td className="py-2 pr-4">3/day</td><td className="py-2">Unlimited</td></tr>
              <tr className="border-b border-slate-100"><td className="py-2 pr-4">Drug Interaction Checks</td><td className="py-2 pr-4">Yes</td><td className="py-2">Yes</td></tr>
              <tr className="border-b border-slate-100"><td className="py-2 pr-4">Caregiver Alerts</td><td className="py-2 pr-4">Family Pro</td><td className="py-2">Family Pro</td></tr>
              <tr className="border-b border-slate-100"><td className="py-2 pr-4">Adherence Tracking</td><td className="py-2 pr-4">Yes</td><td className="py-2">Yes + weekly insights</td></tr>
              <tr className="border-b border-slate-100"><td className="py-2 pr-4">Prescription Scanning</td><td className="py-2 pr-4">No</td><td className="py-2">Yes</td></tr>
              <tr className="border-b border-slate-100"><td className="py-2 pr-4">Ads</td><td className="py-2 pr-4">No</td><td className="py-2">No</td></tr>
            </tbody>
          </table>
        </div>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">How founding access will work</h2>
        <ol className="mt-4 list-decimal pl-6 space-y-2 text-slate-600">
          <li><strong>Join the founding waitlist</strong> — Sign-in is paused while Kynthai prepares its US launch; join at kynthai.app/#founding-waitlist for priority access</li>
          <li><strong>Add your medications</strong> — Enter medication names, dosages, and schedules manually (prescription scanning is on Plus)</li>
          <li><strong>Set up reminders</strong> — Configure smart reminder times with snooze options</li>
          <li><strong>Family alerts</strong> — Free includes missed-dose alerts to 1 caregiver; Family Pro covers unlimited caregivers and up to 4 profiles</li>
          <li><strong>Check interactions</strong> — Kynthai automatically checks for drug interactions when you add medications</li>
          <li><strong>Track adherence</strong> — Review your medication history (weekly summary on Plus)</li>
        </ol>

        <div className="mt-10 rounded-xl border border-emerald-200 bg-emerald-50 p-6">
          <h3 className="text-lg font-semibold text-emerald-900">Join the founding waitlist</h3>
          <p className="mt-2 text-emerald-700">
            Sign-in is paused while Kynthai prepares its US launch. Join the founding waitlist for priority access; nothing is charged today.
          </p>
          <div className="mt-4 flex gap-3">
            <Link href="/#founding-waitlist" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
              Join founding waitlist
            </Link>
            <Link href="/pricing" className="rounded-lg border border-emerald-600 px-4 py-2 text-sm font-medium text-emerald-600 hover:bg-emerald-100">
              View pricing
            </Link>
          </div>
        </div>

        <div className="mt-10 rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
          <p className="font-semibold text-slate-700">Sources &amp; References</p>
          <ul className="mt-2 list-disc pl-5 space-y-1">
            <li>CDC — <a href="https://www.cdc.gov/medicationsafety/index.html" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Medication Safety</a></li>
            <li>WHO — <a href="https://www.who.int/news-room/fact-sheets/detail/adherence-to-long-term-therapies-evidence-for-action" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Adherence to Long-Term Therapies</a></li>
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            <strong>Medical Disclaimer:</strong> This content is for informational purposes only and is not medical advice. Always consult a licensed healthcare provider before making changes to your medication routine. In an emergency, contact your local emergency services immediately.
          </p>
        </div>

        <p className="mt-10 text-sm text-slate-500">
          Related:{' '}
          <Link className="text-emerald-700 underline" href="/learn/best-medication-reminder-app">Best Medication Reminder App</Link>
          {' '}·{' '}
          <Link className="text-emerald-700 underline" href="/learn/medication-reminders">Medication Reminders</Link>
          {' '}·{' '}
          <Link className="text-emerald-700 underline" href="/learn/best-medication-reminder-app-for-elderly-parents">Medication Reminder App for Elderly Parents</Link>
        </p>
      </main>
    </>
  )
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

const FAQS = [
  { q: 'What is Kynthai?', a: 'Kynthai is a family-first health app for medication reminders, caregiver alerts, drug interaction checking, and family health management for US families. Sign-in is paused and the founding waitlist is open; doctor consults and lab bookings are separate partner services, not built into the consumer app. It supports up to 4 family member profiles in one account.' },
  { q: 'Is Kynthai free?', a: 'Launch pricing includes a free tier, but sign-in is paused and no plan can be started today; join the founding waitlist. At launch the Free tier will include 1 member profile, up to 10 medications, 3 AI chats per day, all smart reminders, and drug interaction checks. No credit card required.' },
  { q: 'Does Kynthai check drug interactions?', a: 'Yes. Kynthai includes built-in drug interaction checking that flags potential interactions when you add new medications.' },
  { q: 'Can Kynthai help manage medications for elderly parents?', a: 'Yes. Kynthai provides caregiver alerts, family sharing, large-text interfaces, and remote monitoring for aging parents.' },
  { q: 'How can I improve medication adherence?', a: 'Use smart medication reminders, link doses to daily habits, involve family caregivers, track adherence weekly, and use a medication app with caregiver alerts like Kynthai.' },
  { q: 'What is a drug interaction checker?', a: 'A drug interaction checker is a tool that analyzes your medication list and flags potential interactions between drugs, supplements, and food.' },
  { q: 'How do I manage medications for my family?', a: 'Use a family medication management app like Kynthai that supports multiple member profiles, shared medication lists, caregiver alerts, and adherence tracking.' },
  { q: 'Is there a free medication reminder app with caregiver alerts?', a: 'Kynthai launch pricing includes a free tier, but sign-in is paused today; join the founding waitlist for priority US launch access. At launch it will offer a free tier with smart medication reminders, caregiver alerts, drug interaction checking, and adherence tracking. No credit card required.' },
]

export const metadata: Metadata = {
  title: 'Learn — Medication Reminders, Health Management & More',
  description:
    'Learn about medication reminders, family health management, drug interactions, medication adherence, caregiver tools, and how to choose the best medication reminder app for your family.',
  alternates: { canonical: 'https://kynthai.app/learn' },
  openGraph: {
    title: 'Kynthai Learn — Medication Reminders & Family Health',
    description:
      'Guides and resources on medication reminders, drug interactions, family health management, medication adherence, and choosing the right medication reminder app.',
    url: 'https://kynthai.app/learn',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai Learn' }],
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kynthai Learn — Medication Reminders & Family Health',
    description:
      'Guides and resources on medication reminders, drug interactions, family health management, and choosing the right medication reminder app.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

const guides = [
  { href: '/learn/medication-reminders', title: 'Medication Reminders', desc: 'Why medication reminders matter, how they improve adherence, and tips for building a reliable reminder routine for your family.' },
  { href: '/learn/best-medication-reminder-app', title: 'Best Medication Reminder App', desc: 'A comparison of top medication reminder apps — features, pricing, and which one fits your family needs.' },
  { href: '/learn/best-medication-reminder-app-for-elderly-parents', title: 'Best Medication Reminder App for Elderly Parents', desc: 'How to choose a medication reminder app that works for aging parents — large text, simple interface, caregiver alerts.' },
  { href: '/learn/when-a-parent-refuses-medication', title: 'When a Parent Refuses Medication', desc: 'Refusal is usually a specific problem — swallowing, side effects, cost, or a regimen that no longer fits. The order that actually helps.' },
 { href: '/learn/sharing-medication-care-with-siblings', title: 'Sharing Medication Care with Siblings', desc: 'How to divide the work, share one record, split the cost, and stop the arguments that come from two versions of the same week.' },
 { href: '/learn/family-health-management', title: 'Family Health Management', desc: 'Strategies for coordinating medications, appointments, and care across family members using digital tools.' },
  { href: '/learn/drug-interactions', title: 'Drug Interactions', desc: 'What drug interactions are, how to check for them, and why tracking all medications in one place matters.' },
  { href: '/learn/how-to-improve-medication-adherence', title: 'How to Improve Medication Adherence', desc: 'Proven strategies to improve medication adherence, reduce missed doses, and build reliable medication routines.' },
  { href: '/learn/drug-interaction-checker', title: 'Drug Interaction Checker', desc: 'How to check for drug interactions, common dangerous combinations, food-drug interactions, and prevention tips.' },
  { href: '/learn/family-medication-management', title: 'Family Medication Management', desc: 'Track, organize, and coordinate medications for your entire family with digital tools and caregiver coordination.' },
  { href: '/learn/medication-safety-for-seniors', title: 'Medication Safety for Seniors', desc: 'Essential medication safety tips for elderly patients, drug interactions, polypharmacy, and caregiver tools.' },
  { href: '/learn/free-medication-reminder-app', title: 'Free Medication Reminder App', desc: 'Free-tier launch pricing with caregiver alerts and family sharing; sign-in is paused, founding waitlist open.' },
  { href: '/learn/caregiver-medication-management', title: 'Caregiver Medication Management', desc: 'Tools, tips, and strategies for caregivers managing medications remotely for aging parents and family members.' },
  { href: '/learn/pill-organizer-vs-medication-app', title: 'Pill Organizer vs Medication App', desc: 'Compare pill organizers and medication reminder apps. Pros, cons, and why combining both works best.' },
  { href: '/learn/family-health-tracking', title: 'Family Health Tracking', desc: 'How to track and manage family health records, medications, and appointments across all family members.' },
  { href: '/learn/remote-parent-medication-management', title: 'Managing a Parent’s Medications Remotely', desc: 'One shared medication list, a clear missed-dose alert rule, and a weekly adherence review for long-distance caregivers.' },
  { href: '/learn/missed-dose-alerts-for-family-caregivers', title: 'Missed-dose Alerts for Family Caregivers', desc: 'How caregiver alerts differ from reminders, how to set a humane window, and how to close the loop.' },
  { href: '/learn/sibling-medication-coordination', title: 'Sibling Medication Coordination', desc: 'Divide roles without creating conflicting versions of a parent’s medication list.' },
  { href: '/learn/prescription-scan-medication-setup', title: 'Prescription-scan Medication Setup', desc: 'Faster medication entry from a label photo, with human review of every field.' },
  { href: '/compare', title: 'Compare Medication Apps', desc: 'Honest, dated comparisons with Medisafe, EveryDose, Caring Village, Apple Health Medications and more.' },
  { href: '/what-is-kynthai', title: 'What is Kynthai?', desc: 'The family health app explained — features, pricing, and what it is not.' },
  { href: '/glossary', title: 'Glossary of Health Terms', desc: 'Plain-language definitions of common medication, adherence, and family-health terms.' },
  { href: '/vs/medisafe', title: 'Kynthai vs Medisafe', desc: 'How Kynthai compares to Medisafe for medication management and family care.' },
  { href: '/vs/mytherapy', title: 'Kynthai vs MyTherapy', desc: 'How Kynthai compares to MyTherapy for medication management and family care.' },
  { href: '/vs/pill-reminder', title: 'Kynthai vs Pill Reminder', desc: 'How Kynthai compares to Pill Reminder for medication management and family care.' },
]

export default function LearnPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/learn" pageType="CollectionPage" faqEntries={FAQS} />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · Learn
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Learn about medication management &amp; family health
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>By <strong className="text-slate-700">Chirag Kosti</strong>, Founder of Kynthai</span>
          <span>·</span>
          <span>Last updated: December 19, 2026</span>
        </div>

        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          Kynthai helps families stay on top of medications, track drug interactions, coordinate
          care, and choose the right tools. Explore our guides below.
        </p>

        <div className="mt-10 space-y-6">
          {guides.map((guide) => (
            <Link
              key={guide.href}
              href={guide.href}
              className="block rounded-xl border border-slate-200 p-6 hover:border-emerald-300 hover:shadow-sm transition"
            >
              <h2 className="text-xl font-semibold text-slate-900">{guide.title}</h2>
              <p className="mt-2 text-slate-600">{guide.desc}</p>
            </Link>
          ))}
        </div>

        <div className="mt-10 rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
          <p className="font-semibold text-slate-700">Sources &amp; References</p>
          <ul className="mt-2 list-disc pl-5 space-y-1">
            <li>
              CDC — <a href="https://www.cdc.gov/medicationsafety/index.html" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Medication Safety</a>
            </li>
            <li>
              WHO — <a href="https://www.who.int/news-room/fact-sheets/detail/adherence-to-long-term-therapies-evidence-for-action" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">Adherence to Long-Term Therapies</a>
            </li>
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            <strong>Medical Disclaimer:</strong> This content is for informational purposes only and is not medical advice.
            Always consult a licensed healthcare provider before making changes to your medication routine.
            In an emergency, contact your local emergency services immediately.
          </p>
        </div>

        <p className="mt-10 text-sm text-slate-500">
          Preparing for launch?{' '}
          <Link className="text-emerald-700 underline" href="/#founding-waitlist">
            Join the founding waitlist
          </Link>{' '}
          or{' '}
          <Link className="text-emerald-700 underline" href="/pricing">
            view pricing
          </Link>
          .
        </p>
      </main>
    </>
  )
}

import type { Metadata } from 'next'
export const metadata: Metadata = {
  title: 'Kynthai vs EveryDose: family alerts compared',
  description: 'EveryDose sends scheduled progress reports to family. Kynthai is built around missed-dose caregiver alerts and one shared family medication plan.',
  alternates: { canonical: 'https://kynthai.app/vs/everydose' },
  openGraph: {
    title: 'Kynthai vs EveryDose: family alerts compared',
    description: 'EveryDose sends scheduled progress reports to family. Kynthai is built around missed-dose caregiver alerts and one shared family medication plan.',
    url: 'https://kynthai.app/vs/everydose',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai vs EveryDose: family alerts compared' }],
    type: 'website',
    locale: 'en_US',
  },
  robots: { index: true, follow: true },
}

import { ComparisonPage, KYNTHAI_PRICING_SUMMARY } from '@/components/kynthai/comparison-page'

const FAQ = [
  { q: 'Does EveryDose alert family when a dose is missed?', a: 'EveryDose describes progress sharing as scheduled weekly or monthly progress-report emails to friends you add, plus one-off reports. That is different from an alert triggered by a missed dose.' },
  { q: 'Is EveryDose cheaper than Kynthai?', a: 'Yes, on published pricing checked on 2026-12-17. EveryDose Plus is listed at just under $10/month, with annual pricing shown at two different amounts depending on the store listing. Kynthai Family Pro is priced for up to four profiles in one family account.' },
  { q: 'Which app fits siblings managing a parent together?', a: 'Kynthai is designed for that job: one shared medication list, dose history and missed-dose alerts for invited caregivers. EveryDose Plus supports extra profiles and progress reports, which suits families who want periodic summaries.' },
]

export default function VsEveryDosePage() {
  return (
    <ComparisonPage
      pathname="/vs/everydose"
      competitorName="EveryDose"
      title="Kynthai vs EveryDose"
      intro="EveryDose is a mature native medication-reminder app with progress sharing for family. Kynthai is a web app built around one shared medication plan for US families, where adult children and siblings see the same parent medication list, dose history and missed-dose alerts."
      rows={[
        { label: 'Primary user', kynthai: 'Adult children and siblings coordinating a parent’s medicines', competitor: 'One person managing medicines, with family progress sharing' },
        { label: 'Family visibility', kynthai: 'Shared medication list, dose history and missed-dose caregiver alerts', competitor: 'Scheduled weekly or monthly progress-report emails to added friends' },
        { label: 'Profiles', kynthai: 'Up to 4 family profiles on Family Pro', competitor: 'Up to 5 additional profiles with EveryDose Plus' },
        { label: 'Platforms', kynthai: 'Web app; no native iOS or Android app yet', competitor: 'Native iOS and Android apps' },
        { label: 'Setup', kynthai: 'Type medicines or use AI-assisted prescription scanning, then review each field', competitor: 'Build a medication list in the app' },
        { label: 'Reports', kynthai: 'Family adherence reports on Family Pro', competitor: 'Progress reports and health-journal charts with Plus' },
        { label: 'Availability today', kynthai: 'Coming soon; new sign-in temporarily paused', competitor: 'Available now in app stores' },
        { label: 'Paid plans (USD)', kynthai: KYNTHAI_PRICING_SUMMARY, competitor: 'EveryDose Plus listed at just under $10/month; annual price varies by store listing checked 2026-12-17' },
      ]}
      competitorWins={[
        'Native iOS and Android apps are available today, with app-store reviews and a longer track record.',
        'Published Plus pricing is lower than Kynthai Family Pro.',
        'Progress-report emails are a gentle option when family wants summaries rather than alerts.',
      ]}
      kynthaiWins={[
        'Missed-dose caregiver alerts are the core family loop, not a scheduled summary.',
        'Siblings work from one shared parent medication list and dose history.',
        'Prescription-scan setup and family adherence reports are built for the adult child doing the organising.',
      ]}
      chooseKynthai="You and your siblings need the same live medication plan for a parent, and you want to know when a dose is missed rather than reading a weekly summary."
      chooseCompetitor="You want a native app today, lower published pricing, extra profiles, refill reminders and periodic progress reports for family."
      faq={FAQ}
      sourceNote="EveryDose details are drawn from its public app-store listings, checked on 2026-12-17."
      sourceUrl="https://apps.apple.com/us/app/everydose-medication-reminder/id1188929364"
      sourceLabel="EveryDose on the App Store"
    />
  )
}

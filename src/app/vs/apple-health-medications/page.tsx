import type { Metadata } from 'next'
export const metadata: Metadata = {
  title: 'Kynthai vs Apple Health Medications',
  description: 'Apple Health Medications is free and built into iPhone. Kynthai adds shared family coordination and missed-dose caregiver alerts across devices.',
  alternates: { canonical: 'https://kynthai.app/vs/apple-health-medications' },
  openGraph: {
    title: 'Kynthai vs Apple Health Medications',
    description: 'Apple Health Medications is free and built into iPhone. Kynthai adds shared family coordination and missed-dose caregiver alerts across devices.',
    url: 'https://kynthai.app/vs/apple-health-medications',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai vs Apple Health Medications' }],
    type: 'website',
    locale: 'en_US',
  },
  robots: { index: true, follow: true },
}

import { ComparisonPage, KYNTHAI_PRICING_SUMMARY } from '@/components/kynthai/comparison-page'

const FAQ = [
  { q: 'Is Apple Health Medications free?', a: 'Yes. Medications is built into the Health app on iPhone, iPad and Apple Watch, with dose reminders and follow-up reminders if a medication is not logged 30 minutes after the initial notification.' },
  { q: 'Does Apple Health alert family when a dose is missed?', a: 'Apple describes follow-up reminders to the person taking the medication and health-data sharing with family and friends. It does not describe a missed-dose alert sent to a caregiver in the support page checked on 2026-12-17.' },
  { q: 'When is Kynthai worth paying for?', a: 'When several family members need one shared parent medication list, dose history and missed-dose alerts across different devices, and prescription-scan setup plus adherence reports save the organising adult child time.' },
]

export default function VsAppleHealthPage() {
  return (
    <ComparisonPage
      pathname="/vs/apple-health-medications"
      competitorName="Apple Health Medications"
      title="Kynthai vs Apple Health Medications"
      intro="Apple Health Medications is free, private and built into iPhone, iPad and Apple Watch. Kynthai is a paid web app for US families who need adult children and siblings to share one parent medication list, dose history and missed-dose caregiver alerts across devices."
      rows={[
        { label: 'Primary user', kynthai: 'Adult children and siblings coordinating a parent’s medicines', competitor: 'The iPhone owner managing their own medications' },
        { label: 'Family visibility', kynthai: 'Shared list, dose history and missed-dose alerts to invited caregivers', competitor: 'Health-data sharing can include medications; follow-up reminders go to the person taking them' },
        { label: 'Reminders', kynthai: 'Web dose reminders and caregiver dashboard; background delivery depends on browser and device settings', competitor: 'Dose reminders plus follow-up reminder 30 minutes after an unlogged dose' },
        { label: 'Profiles', kynthai: 'Up to 4 family profiles on Family Pro', competitor: 'Personal Health profile on Apple devices' },
        { label: 'Platforms', kynthai: 'Web app in a browser; no native iOS or Android app yet', competitor: 'iPhone, iPad and Apple Watch' },
        { label: 'Setup', kynthai: 'Type medicines or AI-assisted prescription scanning with human review', competitor: 'Add medications in Health, with health-record suggestions where available' },
        { label: 'Availability today', kynthai: 'Coming soon; new sign-in temporarily paused', competitor: 'Built in and available now on supported Apple devices' },
        { label: 'Paid plans (USD)', kynthai: KYNTHAI_PRICING_SUMMARY, competitor: 'Free with Apple devices' },
      ]}
      competitorWins={[
        'Free and already installed on iPhone, with Apple Watch logging.',
        'Follow-up reminders and Apple privacy controls are strong for one person.',
        'No new account or subscription is needed.',
      ]}
      kynthaiWins={[
        'Built for the family, not only the person taking the medicine.',
        'Missed-dose alerts and a shared dose history help siblings coordinate from different homes and devices.',
        'Prescription-scan setup and adherence reports support the adult child organising care.',
      ]}
      chooseKynthai="Your parent’s medicines are a family job, siblings need one shared record, and someone must be alerted when a dose is missed."
      chooseCompetitor="One person with an iPhone needs simple, free, private reminders and follow-ups for their own medications."
      faq={FAQ}
      sourceNote="Apple details are drawn from Apple Support, checked on 2026-12-17."
      sourceUrl="https://support.apple.com/en-ca/105064"
      sourceLabel="Apple Support: medications"
    />
  )
}

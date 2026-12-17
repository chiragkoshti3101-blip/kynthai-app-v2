import type { Metadata } from 'next'
export const metadata: Metadata = {
  title: 'Missed-dose alerts for family caregivers, explained',
  description: 'A missed-dose alert tells an invited family caregiver that a scheduled dose was not marked taken within an agreed window, so someone can check in before a small miss becomes a pattern.',
  alternates: { canonical: 'https://kynthai.app/learn/missed-dose-alerts-for-family-caregivers' },
  openGraph: {
    title: 'Missed-dose alerts for family caregivers, explained',
    description: 'A missed-dose alert tells an invited family caregiver that a scheduled dose was not marked taken within an agreed window, so someone can check in before a small miss becomes a pattern.',
    url: 'https://kynthai.app/learn/missed-dose-alerts-for-family-caregivers',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Missed-dose alerts for family caregivers, explained' }],
    type: 'website',
    locale: 'en_US',
  },
  robots: { index: true, follow: true },
}

import { BuyerGuidePage } from '@/components/kynthai/buyer-guide-page'

export default function GuidePage() {
  return (
    <BuyerGuidePage
      pathname="/learn/missed-dose-alerts-for-family-caregivers"
      title='Missed-dose alerts for family caregivers, explained'
      intro='A missed-dose alert tells an invited family caregiver that a scheduled dose was not marked taken within an agreed window, so someone can check in before a small miss becomes a pattern.'
      sections={[
    { heading: 'Reminder versus alert', body: 'A reminder goes to the person taking the medicine. A caregiver alert goes to family when the dose remains unconfirmed. Families usually need both: a clear prompt for the parent and a safety net for the adult child.' },
    { heading: 'Set a humane window', body: 'Too short creates false alarms when a parent is showering or out. Too long delays help. Start with a window the family can sustain, then adjust by medicine importance and prescriber guidance.' },
    { heading: 'Close the loop', body: 'When an alert fires, one named person checks in and records the outcome: taken late, skipped on medical advice, refused, unwell, or unreachable. That record is what makes the next decision safer.' },
      ]}
      faq={[
    { q: 'Does a missed-dose alert mean the dose was not taken?', a: 'No. It means the dose was not confirmed in the app within the window. The parent may have taken it and forgotten to log it.' },
    { q: 'Who should receive alerts?', a: 'Start with one primary caregiver and one backup. Alerting everyone usually means nobody owns the follow-up.' },
      ]}
      related={[
    { href: '/learn/remote-parent-medication-management', label: 'remote parent guide' },
    { href: '/features/caregiver-alerts', label: 'caregiver alerts feature' },
    { href: '/compare', label: 'compare apps' },
      ]}
    />
  )
}

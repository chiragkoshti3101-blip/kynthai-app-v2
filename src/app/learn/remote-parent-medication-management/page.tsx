import type { Metadata } from 'next'
export const metadata: Metadata = {
  title: 'How to manage a parent’s medications from another city',
  description: 'Managing a parent’s medications remotely works when the family shares one accurate medication list, agrees who checks missed doses, and reviews adherence weekly instead of relying on memory or group-chat fragments.',
  alternates: { canonical: 'https://kynthai.app/learn/remote-parent-medication-management' },
  openGraph: {
    title: 'How to manage a parent’s medications from another city',
    description: 'Managing a parent’s medications remotely works when the family shares one accurate medication list, agrees who checks missed doses, and reviews adherence weekly instead of relying on memory or group-chat fragments.',
    url: 'https://kynthai.app/learn/remote-parent-medication-management',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'How to manage a parent’s medications from another city' }],
    type: 'website',
    locale: 'en_US',
  },
  robots: { index: true, follow: true },
}

import { BuyerGuidePage } from '@/components/kynthai/buyer-guide-page'

export default function GuidePage() {
  return (
    <BuyerGuidePage
      pathname="/learn/remote-parent-medication-management"
      title='How to manage a parent’s medications from another city'
      intro='Managing a parent’s medications remotely works when the family shares one accurate medication list, agrees who checks missed doses, and reviews adherence weekly instead of relying on memory or group-chat fragments.'
      sections={[
    { heading: 'Start with one source of truth', body: 'Write down every prescription, over-the-counter medicine, vitamin and supplement, with dose, timing, prescriber and pharmacy. Photograph labels where possible. One shared list prevents siblings working from different versions.' },
    { heading: 'Agree the alert rule before you need it', body: 'Decide how long after a scheduled dose counts as missed, who gets alerted first, who calls the parent, and when to escalate to a neighbour, home-care aide or clinician. A reminder without an owner is only a notification.' },
    { heading: 'Review patterns, not single doses', body: 'Look at weekly adherence, repeated missed times, refill dates and side-effect notes. Patterns tell you whether the schedule, pill organiser, pharmacy packaging or prescriber review needs to change.' },
      ]}
      faq={[
    { q: 'Can I know if my parent took their medicine?', a: 'An app can show whether a dose was marked taken, skipped or left unconfirmed. It cannot prove a pill was swallowed. Use missed-dose alerts as a prompt to check in, not as medical certainty.' },
    { q: 'What should siblings share?', a: 'Share the medication list, dose history, refill dates and alert responsibility. Keep access limited to people the parent trusts.' },
      ]}
      related={[
    { href: '/learn/missed-dose-alerts-for-family-caregivers', label: 'missed-dose alerts guide' },
    { href: '/learn/sibling-medication-coordination', label: 'sibling coordination guide' },
    { href: '/what-is-kynthai', label: 'what is Kynthai?' },
      ]}
    />
  )
}

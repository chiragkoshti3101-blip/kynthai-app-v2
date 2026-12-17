import type { Metadata } from 'next'
export const metadata: Metadata = {
  title: 'How siblings can coordinate a parent’s medications without conflict',
  description: 'Sibling medication coordination works when everyone sees the same medication list and dose history, one person owns each follow-up, and changes are recorded once instead of debated from memory.',
  alternates: { canonical: 'https://kynthai.app/learn/sibling-medication-coordination' },
  openGraph: {
    title: 'How siblings can coordinate a parent’s medications without conflict',
    description: 'Sibling medication coordination works when everyone sees the same medication list and dose history, one person owns each follow-up, and changes are recorded once instead of debated from memory.',
    url: 'https://kynthai.app/learn/sibling-medication-coordination',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'How siblings can coordinate a parent’s medications without conflict' }],
    type: 'website',
    locale: 'en_US',
  },
  robots: { index: true, follow: true },
}

import { BuyerGuidePage } from '@/components/kynthai/buyer-guide-page'

export default function GuidePage() {
  return (
    <BuyerGuidePage
      pathname="/learn/sibling-medication-coordination"
      title='How siblings can coordinate a parent’s medications without conflict'
      intro='Sibling medication coordination works when everyone sees the same medication list and dose history, one person owns each follow-up, and changes are recorded once instead of debated from memory.'
      sections={[
    { heading: 'Divide roles, not versions of the truth', body: 'One sibling can own pharmacy refills, another weekday check-ins, another appointments. But the medication list itself must be single and shared, with prescriber changes dated and attributed.' },
    { heading: 'Make the invisible work visible', body: 'Log calls, refusals, side effects, refill pickups and clinician instructions. Visibility reduces the common conflict where one sibling feels they carry everything and others cannot see it.' },
    { heading: 'Review together monthly', body: 'Check adherence patterns, upcoming refills, costs and whether the regimen still fits the parent’s routine. Bring the shared record to prescriber and pharmacist conversations.' },
      ]}
      faq={[
    { q: 'What if siblings disagree about a medicine?', a: 'Do not change doses by family vote. Record the concern, contact the prescriber or pharmacist, and update the shared list only after professional guidance.' },
    { q: 'Should every sibling get every alert?', a: 'Usually no. Use a primary and backup alert owner, with summaries for the wider family.' },
      ]}
      related={[
    { href: '/learn/sharing-medication-care-with-siblings', label: 'sharing care with siblings' },
    { href: '/learn/remote-parent-medication-management', label: 'remote parent guide' },
    { href: '/vs/caring-village', label: 'Kynthai vs Caring Village' },
      ]}
    />
  )
}

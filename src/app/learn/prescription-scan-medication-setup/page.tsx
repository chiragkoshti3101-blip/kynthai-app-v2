import type { Metadata } from 'next'
export const metadata: Metadata = {
  title: 'Prescription-scan medication setup: faster entry, human review',
  description: 'Prescription scanning can turn a label photo into a draft medication schedule, but every medicine name, dose and timing must be reviewed by a person before reminders rely on it.',
  alternates: { canonical: 'https://kynthai.app/learn/prescription-scan-medication-setup' },
  openGraph: {
    title: 'Prescription-scan medication setup: faster entry, human review',
    description: 'Prescription scanning can turn a label photo into a draft medication schedule, but every medicine name, dose and timing must be reviewed by a person before reminders rely on it.',
    url: 'https://kynthai.app/learn/prescription-scan-medication-setup',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Prescription-scan medication setup: faster entry, human review' }],
    type: 'website',
    locale: 'en_US',
  },
  robots: { index: true, follow: true },
}

import { BuyerGuidePage } from '@/components/kynthai/buyer-guide-page'

export default function GuidePage() {
  return (
    <BuyerGuidePage
      pathname="/learn/prescription-scan-medication-setup"
      title='Prescription-scan medication setup: faster entry, human review'
      intro='Prescription scanning can turn a label photo into a draft medication schedule, but every medicine name, dose and timing must be reviewed by a person before reminders rely on it.'
      sections={[
    { heading: 'What scanning is good at', body: 'Scanning reduces typing when a parent has many medicines. It can suggest the medicine name, strength, directions and refill details from a clear label photo.' },
    { heading: 'Where it can go wrong', body: 'Similar medicine names, abbreviations, changed directions and poor photos can produce wrong drafts. AI extraction is not a pharmacist check, and interaction screening can miss risks.' },
    { heading: 'A safe setup routine', body: 'Scan one label at a time, compare every field with the bottle, confirm timing with the parent’s routine, and ask a pharmacist when directions are unclear. Re-check the list after every prescriber change or hospital discharge.' },
      ]}
      faq={[
    { q: 'Can I trust prescription scanning completely?', a: 'No. Treat the scan as a draft. Review each field against the label and confirm unclear directions with a pharmacist or prescriber.' },
    { q: 'Does scanning check interactions?', a: 'Kynthai interaction screening is informational and limited. It can flag some known conflicts and can miss others.' },
      ]}
      related={[
    { href: '/features/prescription-scanning', label: 'prescription scanning feature' },
    { href: '/learn/drug-interactions', label: 'drug interactions guide' },
    { href: '/what-is-kynthai', label: 'what is Kynthai?' },
      ]}
    />
  )
}

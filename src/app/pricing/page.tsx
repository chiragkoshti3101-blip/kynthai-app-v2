import { Metadata } from 'next'
import { PricingPage } from '@/components/kynthai/pricing-page'
import { ErrorBoundary } from '@/components/kynthai/error-boundary'
import { StructuredData } from '@/components/structured-data'

import { FAMILY_MONTHLY_LABEL, FAMILY_YEARLY_LABEL, PLUS_MONTHLY_LABEL, PLUS_YEARLY_LABEL } from '@/lib/currency';
export const metadata: Metadata = {
  title: 'Pricing — Consumer plans for family medication (2026)',
  description: 'Kynthai consumer pricing for family medication reminders: Free, Plus and Family Pro. Separate offerings for doctors, labs and employers.',
  alternates: { canonical: 'https://kynthai.app/pricing' },
  openGraph: {
    title: 'Kynthai Pricing — Consumer Plans for Family Medication (2026)',
    description: 'Free, Plus (' + PLUS_MONTHLY_LABEL + '/mo or ' + PLUS_YEARLY_LABEL + '/yr), Family Pro (' + FAMILY_MONTHLY_LABEL + '/mo or ' + FAMILY_YEARLY_LABEL + '/yr). Separate plans for doctors, labs and employers.',
    images: ['/og-image.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kynthai Pricing — Consumer Plans for Family Medication (2026)',
    description: 'Free, Plus (' + PLUS_MONTHLY_LABEL + '/mo or ' + PLUS_YEARLY_LABEL + '/yr), Family Pro (' + FAMILY_MONTHLY_LABEL + '/mo or ' + FAMILY_YEARLY_LABEL + '/yr). Separate plans for doctors, labs and employers.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

export default function PricingRoutePage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/pricing" />
      <ErrorBoundary>
        <PricingPage />
      </ErrorBoundary>
    </>
  )
}

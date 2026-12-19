import type { Metadata } from 'next'
import { HOME_FAQS } from '@/components/kynthai/faq-data'
import { StructuredData } from '@/components/structured-data'
import { LandingRoute } from './landing-route'
import { isSignInDisabled } from '@/lib/signin-pause'

const availabilityLine = isSignInDisabled()
  ? 'Join the founding waitlist for priority launch access.'
  : 'Free to start.'

// Keep the public landing route fresh without making every request dynamic.
// Authenticated portals and all health-data APIs remain uncached elsewhere.
export const metadata: Metadata = {
  title: 'Kynthai — Medication Reminders & Caregiver Coordination (Web App)',
  description:
    'Kynthai is a web app for US families caring for aging parents: medication reminders, caregiver alerts and one shared medication list. ' +
    availabilityLine,
  keywords: [
    'medication reminder app',
    'caregiver coordination',
    'medication management for aging parents',
    'family medication list',
    'missed dose alerts',
    'health app for caregivers',
  ],
  alternates: {
    canonical: 'https://kynthai.app',
  },
  openGraph: {
    title: 'Kynthai — Family medication, coordinated. (2026)',
    description:
      'Medication reminders and caregiver alerts for US families caring for aging parents. Kynthai is a web app. ' +
      availabilityLine,
    url: 'https://kynthai.app',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai family medication web app' }],
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kynthai — Family medication, coordinated. (2026)',
    description:
      'Medication reminders and caregiver alerts for US families caring for aging parents. Kynthai is a web app. ' +
      availabilityLine,
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
}

export const revalidate = 60

/**
 * Root page.
 *
 * Renders the real landing on the server: the same tree the client hydrates,
 * so there is no SEO-fallback → interactive swap after load. `LandingRoute` is
 * a client component (it needs the router and the app store), but it is still
 * server-rendered, which is what keeps the first paint stable.
 */
export default function RootPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/" faqEntries={HOME_FAQS} />
      <LandingRoute />
    </>
  )
}

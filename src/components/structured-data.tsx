import type { FaqEntry } from '@/components/kynthai/faq-data'
import { offerPrice } from '@/lib/currency'

const SOCIAL_PROFILES = ['https://www.linkedin.com/company/kynthai/', 'https://www.wikidata.org/wiki/Q142354672', 'https://github.com/chiragkoshti3101-blip/kynthai-app-v2'] as const

/**
 * StructuredData — Server Component.
 *
 * Site identity is rendered once from the root layout. Page-specific WebPage,
 * breadcrumb, and FAQ schema are supplied by the route that owns the content.
 * Keeping FAQ data route-local prevents unrelated pages from advertising FAQs
 * they do not visibly contain.
 */

const BASE_URL = 'https://kynthai.app'

const KYNTHAI_CONTACT = {
  email: 'privacy@kynthai.app',
} as const

// Only list profiles that actually exist.
// Wikidata and GitHub repo added for entity consistency (GEO).

const LAST_CONTENT_UPDATE = '2026-12-17'

const WEBSITE_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${BASE_URL}/#website`,
  name: 'Kynthai',
  url: BASE_URL,
  inLanguage: 'en',
  publisher: { '@id': `${BASE_URL}/#organization` },
} as const

const SOFTWARE_APP_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  '@id': `${BASE_URL}/#software`,
  name: 'Kynthai',
  applicationCategory: 'HealthApplication',
  applicationSubCategory: 'Family Medication Management',
  operatingSystem: 'Web browser',
  softwareVersion: '2.0.0',
  description:
    'The shared medication plan for US families: adult children and siblings see the same parent medication list, dose history and missed-dose alerts, with prescription-scan setup and adherence reports. Coming soon; new sign-in is temporarily paused.', 
  url: BASE_URL,
  installUrl: `${BASE_URL}/download`,
  offers: [
    { '@type': 'Offer', name: 'Free Plan', price: '0', priceCurrency: 'USD' },
    { '@type': 'Offer', name: 'Plus (monthly)', price: offerPrice('plus', 'monthly'), priceCurrency: 'USD', billingIncrement: 'P1M' },
    { '@type': 'Offer', name: 'Plus (annual)', price: offerPrice('plus', 'yearly'), priceCurrency: 'USD', billingIncrement: 'P1Y' },
    { '@type': 'Offer', name: 'Family Pro (monthly)', price: offerPrice('family_pro', 'monthly'), priceCurrency: 'USD', billingIncrement: 'P1M' },
    { '@type': 'Offer', name: 'Family Pro (annual)', price: offerPrice('family_pro', 'yearly'), priceCurrency: 'USD', billingIncrement: 'P1Y' },
  ],
  featureList: [
    'Smart medication reminders',
    'Caregiver coordination and missed-dose alerts',
    'Prescription scanning (AI-assisted)',
    'Drug and food interaction screening (informational)',
    'Family member profiles',
    'Family adherence reports',
    'Privacy-first data handling',
  ],
  author: { '@id': `${BASE_URL}/#organization` },
  publisher: { '@id': `${BASE_URL}/#organization` },
} as const

// One canonical organization entity. Kynthai is a health-management company;
// this does not claim that Kynthai itself is a hospital or licensed provider.
const ORG_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${BASE_URL}/#organization`,
  name: 'Kynthai',
  description:
    'Kynthai LLC makes the shared medication plan for US families: adult children and siblings see the same parent medication list, dose history and missed-dose alerts.',
  url: BASE_URL,
  logo: `${BASE_URL}/icon-512.png`,
  ...KYNTHAI_CONTACT,
  legalName: 'Kynthai LLC',
  disambiguatingDescription:
    'Kynthai LLC is a family health software company in Harrisonville, Missouri. The word kynthai is also a Pnar and Khasi term from Meghalaya, India, and is unrelated to this company.',
  address: {
    '@type': 'PostalAddress',
    streetAddress: '117 S Lexington St, Suite 100',
    addressLocality: 'Harrisonville',
    addressRegion: 'MO',
    postalCode: '64701',
    addressCountry: 'US',
  },
  founder: { '@type': 'Person', name: 'Chirag Kosti' },
  brand: { '@type': 'Brand', name: 'Kynthai' },
  contactPoint: [
    {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: 'support@kynthai.app',
      availableLanguage: ['English'],
    },
    {
      '@type': 'ContactPoint',
      contactType: 'privacy',
      email: 'privacy@kynthai.app',
      availableLanguage: ['English'],
    },
  ],
  ...(SOCIAL_PROFILES.length ? { sameAs: [...SOCIAL_PROFILES] } : {}),
  knowsAbout: [
    'Medication Adherence',
    'Family Caregiver Coordination',
    'Missed-dose Alerts',
    'Family Health Management',
    'AI Health Assistant',
    'Telemedicine',
    'Lab Test Booking',
    'Privacy-first Healthcare',
  ],
} as const

// HowTo schema for the medication reminder setup guide
const HOWTO_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'HowTo',
  '@id': `${BASE_URL}/#howto`,
  name: 'How to set up medication reminders for your family with Kynthai',
  description:
    'Step-by-step guide to setting up medication reminders, adding family members, and tracking adherence with Kynthai.',
  totalTime: 'PT10M',
  estimatedCost: { '@type': 'MonetaryAmount', currency: 'USD', value: '0' },
  supply: [
    { '@type': 'HowToSupply', name: 'Smartphone or computer' },
    { '@type': 'HowToSupply', name: 'Medication list' },
  ],
  tool: [
    { '@type': 'HowToTool', name: 'Kynthai app' },
  ],
  step: [
    {
      '@type': 'HowToStep',
      position: 1,
      name: 'Create your account',
      text: 'Kynthai is coming soon and new sign-in is temporarily paused. When sign-in opens, create a free account at kynthai.app; no credit card is required for the free plan.',
      url: `${BASE_URL}/register`,
    },
    {
      '@type': 'HowToStep',
      position: 2,
      name: 'Add family members',
      text: 'Add up to 4 family member profiles (Family Pro plan) or start with 1 member on the free plan.',
      url: `${BASE_URL}/features`,
    },
    {
      '@type': 'HowToStep',
      position: 3,
      name: 'Add medications',
      text: 'Enter each medication name, dosage, frequency, and timing. Use prescription scanning for faster entry.',
      url: `${BASE_URL}/learn/medication-reminders`,
    },
    {
      '@type': 'HowToStep',
      position: 4,
      name: 'Set reminder times',
      text: 'Choose reminder times that match your daily routine. Link doses to meals or habits for better adherence.',
      url: `${BASE_URL}/learn/how-to-improve-medication-adherence`,
    },
    {
      '@type': 'HowToStep',
      position: 5,
      name: 'Enable caregiver alerts',
      text: 'Invite family caregivers to receive missed-dose alerts and track adherence remotely.',
      url: `${BASE_URL}/learn/caregiver-medication-management`,
    },
    {
      '@type': 'HowToStep',
      position: 6,
      name: 'Check drug interactions',
      text: 'Kynthai screens new medications for some known drug and food interactions. It is informational only and can miss risks.' ,
      url: `${BASE_URL}/learn/drug-interactions`,
    },
  ],
} as const

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === '/') return ''
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`
  return path.endsWith('/') ? path.slice(0, -1) : path
}

function breadcrumbSchema(pathname: string) {
  const normalizedPath = normalizePathname(pathname)
  const parts = normalizedPath.split('/').filter(Boolean)
  const items = parts.map((part, i) => ({
    '@type': 'ListItem' as const,
    position: i + 2,
    name: part
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' '),
    item: `${BASE_URL}/${parts.slice(0, i + 1).join('/')}`,
  }))

  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList' as const,
    '@id': `${BASE_URL}${normalizedPath || '/'}#breadcrumb`,
    itemListElement: [
      { '@type': 'ListItem' as const, position: 1, name: 'Home', item: BASE_URL },
      ...items,
    ],
  }
}

type PageType = 'WebPage' | 'Article' | 'CollectionPage' | 'AboutPage' | 'ContactPage'

function webPageSchema(pathname: string, pageType: PageType = 'WebPage') {
  const normalizedPath = normalizePathname(pathname)
  const url = `${BASE_URL}${normalizedPath}`
  const isFaq = normalizedPath === '/faq'

  return {
    '@context': 'https://schema.org',
    '@type': pageType,
    '@id': `${url || BASE_URL}#webpage`,
    name: isFaq ? 'Frequently asked questions — Kynthai' : "Kynthai — Your family's health, connected.",
    description: isFaq
      ? 'Common questions about Kynthai medication reminders, the web app, notifications, and accounts.'
      : 'Medication reminders and caregiver coordination for families caring for aging parents.',
    url: url || BASE_URL,
    inLanguage: 'en',
    isAccessibleForFree: true,
    accessibilitySummary:
      'Designed for keyboard navigation and screen readers; accessibility is an ongoing effort.',
    isPartOf: { '@id': `${BASE_URL}/#website` },
    dateModified: LAST_CONTENT_UPDATE,
    ...(pageType === 'Article'
      ? {
          author: { '@type': 'Organization', name: 'Kynthai', url: BASE_URL },
          publisher: { '@id': `${BASE_URL}/#organization` },
        }
      : {}),
    speakable: {
      '@type': 'SpeakableSpecification',
      cssSelector: ['h1', '[data-speakable]'],
    },
  }
}

function faqSchema(pathname: string, entries: readonly FaqEntry[]) {
  const normalizedPath = normalizePathname(pathname)
  const url = `${BASE_URL}${normalizedPath}`

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${url || BASE_URL}#faqpage`,
    mainEntity: entries.map(entry => ({
      '@type': 'Question' as const,
      name: entry.q,
      acceptedAnswer: {
        '@type': 'Answer' as const,
        text: entry.a,
      },
    })),
  }
}

interface StructuredDataProps {
  /** Adds the canonical site identity when this is the root layout. */
  includeSiteIdentity?: boolean
  /** Adds route-specific WebPage and breadcrumb schema. */
  pathname?: string
  /** Page entity type: Article for guides, CollectionPage for hubs. */
  pageType?: PageType
  /** Include only FAQs that are actually rendered on this route. */
  faqEntries?: readonly FaqEntry[]
}

export function StructuredData({
  includeSiteIdentity = true,
  pathname,
  pageType = 'WebPage',
  faqEntries,
}: StructuredDataProps) {
  const schemas: Record<string, unknown>[] = includeSiteIdentity
    ? [WEBSITE_SCHEMA, SOFTWARE_APP_SCHEMA, ORG_SCHEMA, HOWTO_SCHEMA]
    : []

  if (pathname) {
    schemas.push(webPageSchema(pathname, pageType), breadcrumbSchema(pathname))
  }

  if (pathname && faqEntries?.length) {
    schemas.push(faqSchema(pathname, faqEntries))
  }

  return (
    <>
      {schemas.map((schema, i) => (
        <script
          key={`${schema['@type']}-${i}`}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
    </>
  )
}

/**
 * Compatibility helper for callers that need the schema objects directly.
 */
export function usePageStructuredData(
  pathname: string,
  faqEntries: readonly FaqEntry[] = [],
) {
  return {
    org: ORG_SCHEMA,
    breadcrumb: breadcrumbSchema(pathname),
    webpage: webPageSchema(pathname),
    faq: faqEntries.length ? faqSchema(pathname, faqEntries) : null,
  }
}

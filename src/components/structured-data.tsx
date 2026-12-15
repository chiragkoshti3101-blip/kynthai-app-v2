import type { FaqEntry } from '@/components/kynthai/faq-data'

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
  applicationSubCategory: 'Family Health Management',
  operatingSystem: 'Web browser',
  description:
    "Family medication reminder and caregiver coordination web app. AI health tools are informational previews; consultations and lab bookings depend on partner availability.",
  url: BASE_URL,
  installUrl: `${BASE_URL}/download`,
  offers: [
    { '@type': 'Offer', name: 'Free Plan', price: '0', priceCurrency: 'USD' },
    { '@type': 'Offer', name: 'Plus (monthly)', price: '19.99', priceCurrency: 'USD', billingIncrement: 'P1M' },
    { '@type': 'Offer', name: 'Plus (annual)', price: '119.00', priceCurrency: 'USD', billingIncrement: 'P1Y' },
    { '@type': 'Offer', name: 'Family Pro (monthly)', price: '39.99', priceCurrency: 'USD', billingIncrement: 'P1M' },
    { '@type': 'Offer', name: 'Family Pro (annual)', price: '249.00', priceCurrency: 'USD', billingIncrement: 'P1Y' },
  ],
  featureList: [
    'Smart medication reminders',
    'Doctor consultations where available',
    'Lab test booking where available',
    'Family health management',
    'AI health information (preview)',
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
    'Kynthai connects patients, families, doctors, and labs in one privacy-first care experience across supported markets.',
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
  founder: { '@type': 'Person', name: 'Chirag Koshti' },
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
  foundingDate: '2025',
  ...(SOCIAL_PROFILES.length ? { sameAs: [...SOCIAL_PROFILES] } : {}),
  knowsAbout: [
    'Medication Adherence',
    'Family Health Management',
    'AI Health Assistant',
    'Telemedicine',
    'Lab Test Booking',
    'Privacy-first Healthcare',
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
      ? 'Common questions about Kynthai medication reminders, notifications, the Android app, and accounts.'
      : 'Family medication reminders and care coordination. Optional services depend on availability.',
    url: url || BASE_URL,
    inLanguage: 'en',
    isAccessibleForFree: true,
    accessibilitySummary:
      'Designed for keyboard navigation and screen readers; accessibility is an ongoing effort.',
    isPartOf: { '@id': `${BASE_URL}/#website` },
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
    ? [WEBSITE_SCHEMA, SOFTWARE_APP_SCHEMA, ORG_SCHEMA]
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

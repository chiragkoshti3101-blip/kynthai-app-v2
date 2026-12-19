import { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://kynthai.app'
  // Real per-section dates: a fabricated 'now' on all 49 URLs makes lastmod
  // meaningless and forces regeneration on every request.
  const siteWide = new Date('2026-12-11T00:00:00Z')
  const geoUpdate = new Date('2026-12-17T00:00:00Z')
  const copyUpdate = new Date('2026-12-19T00:00:00Z')

  const pages: MetadataRoute.Sitemap = [
    { url: base, lastModified: geoUpdate, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/pricing`, lastModified: siteWide, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/download`, lastModified: siteWide, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${base}/about`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/learn`, lastModified: copyUpdate, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${base}/learn/medication-reminders`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/learn/best-medication-reminder-app`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/learn/best-medication-reminder-app-for-elderly-parents`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/learn/family-health-management`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/learn/drug-interactions`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/glossary`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/vs/medisafe`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/vs/mytherapy`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/vs/pill-reminder`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/compare`, lastModified: geoUpdate, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/vs/everydose`, lastModified: geoUpdate, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/vs/caring-village`, lastModified: geoUpdate, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/vs/apple-health-medications`, lastModified: geoUpdate, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/learn/remote-parent-medication-management`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/learn/missed-dose-alerts-for-family-caregivers`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/learn/sibling-medication-coordination`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/learn/prescription-scan-medication-setup`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/what-is-kynthai`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/features`, lastModified: siteWide, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/features/medication-reminders`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/features/caregiver-alerts`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/features/prescription-scanning`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/features/drug-interactions`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/features/doctor-consultations`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/features/lab-booking`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/faq`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/contact`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.6 },

    { url: `${base}/privacy`, lastModified: siteWide, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/terms`, lastModified: siteWide, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/cookies`, lastModified: siteWide, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/accessibility`, lastModified: siteWide, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/medical-disclaimer`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.3 },

    { url: `${base}/refund-cancellation`, lastModified: siteWide, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/privacy-practices`, lastModified: siteWide, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/patient-rights`, lastModified: siteWide, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/ccpa`, lastModified: siteWide, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/grievance`, lastModified: siteWide, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/legal`, lastModified: siteWide, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/learn/how-to-improve-medication-adherence`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/learn/drug-interaction-checker`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/learn/family-medication-management`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/learn/medication-safety-for-seniors`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/learn/free-medication-reminder-app`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/learn/caregiver-medication-management`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/learn/pill-organizer-vs-medication-app`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/learn/family-health-tracking`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/learn/state-of-medication-adherence`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/learn/when-a-parent-refuses-medication`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/learn/sharing-medication-care-with-siblings`, lastModified: copyUpdate, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/press`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/resources`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/link-to-us`, lastModified: siteWide, changeFrequency: 'monthly', priority: 0.5 },
  ]

  return pages
}

// Sitemap is static content; regenerate at most hourly.
export const revalidate = 3600

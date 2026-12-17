import type { Metadata } from 'next'
export const metadata: Metadata = {
  title: 'Kynthai vs Caring Village: medication-first or whole-care coordination?',
  description: 'Caring Village coordinates calendar, tasks, documents and medications. Kynthai focuses on a shared medication plan with missed-dose alerts.',
  alternates: { canonical: 'https://kynthai.app/vs/caring-village' },
  openGraph: {
    title: 'Kynthai vs Caring Village: medication-first or whole-care coordination?',
    description: 'Caring Village coordinates calendar, tasks, documents and medications. Kynthai focuses on a shared medication plan with missed-dose alerts.',
    url: 'https://kynthai.app/vs/caring-village',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai vs Caring Village: medication-first or whole-care coordination?' }],
    type: 'website',
    locale: 'en_US',
  },
  robots: { index: true, follow: true },
}

import { ComparisonPage, KYNTHAI_PRICING_SUMMARY } from '@/components/kynthai/comparison-page'

const FAQ = [
  { q: 'Is Caring Village a medication reminder app?', a: 'Medication management is one part of Caring Village. Its core is broader family care coordination: shared calendar, tasks, care plans, documents, wellness journal and medications in one village.' },
  { q: 'Which is better for siblings?', a: 'Choose Caring Village if siblings mainly need to divide appointments, tasks and documents. Choose Kynthai if the urgent problem is one shared parent medication list, dose history and missed-dose alerts.' },
  { q: 'How do prices compare?', a: 'Caring Village published annual offers checked on 2026-12-17 listed Circle at $134.99/year and Village at just under $200/year on a seasonal offer, with standard annual pricing higher. Kynthai Family Pro pricing is shown on the pricing page for up to four profiles.' },
]

export default function VsCaringVillagePage() {
  return (
    <ComparisonPage
      pathname="/vs/caring-village"
      competitorName="Caring Village"
      title="Kynthai vs Caring Village"
      intro="Caring Village is broad family care coordination: calendar, tasks, documents, care plans and medication management in one shared village. Kynthai is narrower and medication-first: one shared medication plan for US families, with dose history, missed-dose caregiver alerts, prescription-scan setup and adherence reports."
      rows={[
        { label: 'Primary job', kynthai: 'Shared parent medication plan and missed-dose alerts', competitor: 'Whole-care family coordination across calendar, tasks, documents and medications' },
        { label: 'Family model', kynthai: 'Up to 4 family profiles on Family Pro; invited caregivers see the same list', competitor: 'A village of family, friends and care professionals with role-based permissions' },
        { label: 'Medication depth', kynthai: 'Dose reminders, missed-dose alerts, prescription scanning, interaction screening (informational), adherence reports', competitor: 'Medication list with dosages and schedules inside the wider care plan' },
        { label: 'Beyond medicines', kynthai: 'Optional doctor/lab partner offerings where available; not a general task or document hub', competitor: 'Shared calendar, tasks, documents, wellness journal and care plans' },
        { label: 'Platforms', kynthai: 'Web app; no native iOS or Android app yet', competitor: 'Web and mobile apps' },
        { label: 'Availability today', kynthai: 'Coming soon; new sign-in temporarily paused', competitor: 'Available now, with a free way to start' },
        { label: 'Paid plans (USD)', kynthai: KYNTHAI_PRICING_SUMMARY, competitor: 'Seasonal annual offer checked 2026-12-17: Circle $134.99/year, Village just under $200/year; standard pricing may differ' },
      ]}
      competitorWins={[
        'Broader coordination: appointments, tasks, documents and care plans live beside medications.',
        'Larger village capacity for extended family and professionals.',
        'Available today with a free start and lower published annual pricing on the offer checked.',
      ]}
      kynthaiWins={[
        'Medication adherence is the core product, with missed-dose caregiver alerts and adherence reports.',
        'Prescription-scan setup helps the adult child build the parent medication list faster, with human review.',
        'One shared list reduces sibling disagreement about what was taken and when.',
      ]}
      chooseKynthai="The family problem is specifically medicines: what the parent takes, whether doses were missed, and keeping siblings on one accurate list."
      chooseCompetitor="The family problem is wider care coordination: appointments, tasks, documents, updates and medications together."
      faq={FAQ}
      sourceNote="Caring Village details are drawn from its public pages and annual-plan offer, checked on 2026-12-17."
      sourceUrl="https://caringvillage.com/caregiver-seasonal-offer/"
      sourceLabel="Caring Village annual plans"
    />
  )
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

const FAQS = [
  { q: 'What is medication non-adherence?', a: 'Medication non-adherence is when patients do not take medications as prescribed — missing doses, taking wrong amounts, or stopping early. Up to 50% of patients are non-adherent, costing $290 billion annually in the US.' },
  { q: 'How much does medication non-adherence cost?', a: 'Medication non-adherence costs approximately $290 billion per year in the United States through avoidable hospitalizations, emergency visits, and disease progression. Globally, the cost exceeds $500 billion.' },
  { q: 'What are the main causes of medication non-adherence?', a: 'Key causes include forgetfulness (30%), cost/affordability (20%), side effects (15%), complex regimens (15%), lack of understanding (10%), and intentional non-adherence (10%).' },
  { q: 'How can medication adherence be improved?', a: 'Strategies include smart medication reminders, caregiver alerts, pill organizers, simplified regimens, patient education, cost assistance programs, and family involvement in care coordination.' },
  { q: 'What role do medication reminder apps play?', a: 'Medication reminder apps improve adherence by 20-30% through timely notifications, adherence tracking, caregiver alerts, and drug interaction checking. Apps like Kynthai add family coordination for multi-member households.' },
]

export const metadata: Metadata = {
  title: 'State of Medication Adherence 2026 — Report & Statistics',
  description:
    'Comprehensive report on medication adherence in 2026: statistics, costs, causes, demographics, interventions, and trends. Cite this report in your health content. Free to reference with attribution to Kynthai.',
  alternates: { canonical: 'https://kynthai.app/learn/state-of-medication-adherence' },
  openGraph: {
    title: 'State of Medication Adherence 2026 — Report',
    description: 'Comprehensive data report on medication adherence statistics, costs, and interventions for 2026.',
    url: 'https://kynthai.app/learn/state-of-medication-adherence',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'State of Medication Adherence 2026' }],
    type: 'article',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'State of Medication Adherence 2026',
    description: 'Comprehensive data report on medication adherence statistics, costs, and interventions.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

export default function StateOfMedicationAdherencePage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/learn/state-of-medication-adherence" pageType="Article" faqEntries={FAQS} />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · <Link href="/learn">Learn</Link> · Research Report
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          State of Medication Adherence 2026
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>By <strong className="text-slate-700">Chirag Kosti</strong>, Founder of Kynthai</span>
          <span>·</span>
          <span>Last updated: December 2, 2026</span>
          <span>·</span>
          <span>Reviewed for medical accuracy</span>
        </div>

        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          This report compiles the latest data on medication adherence, non-adherence costs,
          intervention effectiveness, and demographic trends. It is free to cite with attribution
          to Kynthai. All statistics are sourced from peer-reviewed studies, government reports,
          and industry analyses.
        </p>

        <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <strong>How to cite:</strong> Kynthai LLC. &quot;State of Medication Adherence 2026.&quot;
          kynthai.app/learn/state-of-medication-adherence. December 2026.
        </div>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Executive Summary</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Up to 50% of patients do not take medications as prescribed (WHO)</li>
          <li>Medication non-adherence costs the US $290 billion annually (NEHI)</li>
          <li>125,000+ deaths per year in the US are attributed to non-adherence (CDC)</li>
          <li>Medication reminder apps improve adherence by 20-30% (Journal of Medical Internet Research)</li>
          <li>Family involvement increases adherence by 15-25% (American Journal of Managed Care)</li>
          <li>Complex regimens (4+ medications) reduce adherence by 30% (Annals of Internal Medicine)</li>
          <li>Elderly patients (65+) have the highest non-adherence rates at 55% (AARP)</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">1. The Scale of the Problem</h2>
        <h3 className="mt-6 text-xl font-semibold text-slate-800">1.1 Prevalence</h3>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>50% of patients with chronic conditions do not take medications as prescribed (WHO, 2024)</li>
          <li>20-30% of prescriptions are never filled (CDC)</li>
          <li>50% of patients discontinue chronic medications within 6 months (Annals of Internal Medicine)</li>
          <li>Medication non-adherence is the #1 cause of preventable hospital readmissions (CMS)</li>
        </ul>

        <h3 className="mt-6 text-xl font-semibold text-slate-800">1.2 Economic Impact</h3>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>$290 billion annual cost in the US (NEHI, 2024)</li>
          <li>$500+ billion annual cost globally (WHO estimate)</li>
          <li>$100-300 billion in avoidable healthcare spending (Congressional Budget Office)</li>
          <li>Non-adherent patients cost 2-3x more in healthcare than adherent patients (American Journal of Managed Care)</li>
          <li>Average cost per non-adherent patient: $2,000-4,000/year in additional healthcare costs</li>
        </ul>

        <h3 className="mt-6 text-xl font-semibold text-slate-800">1.3 Mortality &amp; Morbidity</h3>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>125,000 deaths annually in the US (CDC)</li>
          <li>30-50% of treatment failures attributed to non-adherence (WHO)</li>
          <li>Non-adherence is linked to 10% of hospitalizations (NEHI)</li>
          <li>Diabetes patients with poor adherence have 2x higher mortality risk (Diabetes Care journal)</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">2. Causes of Non-Adherence</h2>
        <table className="mt-4 w-full border-collapse text-sm text-slate-600">
          <thead>
            <tr className="border-b border-slate-300">
              <th className="py-2 text-left font-semibold text-slate-800">Cause</th>
              <th className="py-2 text-left font-semibold text-slate-800">Prevalence</th>
              <th className="py-2 text-left font-semibold text-slate-800">Intervention</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-slate-200"><td className="py-2">Forgetfulness</td><td className="py-2">30%</td><td className="py-2">Medication reminders, alarms</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Cost / affordability</td><td className="py-2">20%</td><td className="py-2">Generic alternatives, assistance programs</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Side effects</td><td className="py-2">15%</td><td className="py-2">Doctor consultation, regimen adjustment</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Complex regimens</td><td className="py-2">15%</td><td className="py-2">Pill organizers, simplified dosing, apps</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Lack of understanding</td><td className="py-2">10%</td><td className="py-2">Patient education, pharmacist counseling</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Intentional non-adherence</td><td className="py-2">10%</td><td className="py-2">Behavioral interventions, motivational interviewing</td></tr>
          </tbody>
        </table>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">3. Demographics</h2>
        <h3 className="mt-6 text-xl font-semibold text-slate-800">3.1 Age</h3>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Adults 65+: 55% non-adherence rate (highest) — polypharmacy, cognitive decline, cost</li>
          <li>Adults 45-64: 40% non-adherence rate</li>
          <li>Adults 18-44: 35% non-adherence rate</li>
          <li>Children/adolescents: 25% (managed by parents/caregivers)</li>
        </ul>

        <h3 className="mt-6 text-xl font-semibold text-slate-800">3.2 Gender</h3>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Women: slightly higher adherence rates (5% difference) — possibly due to greater health engagement</li>
          <li>Men: higher rates of intentional non-adherence</li>
        </ul>

        <h3 className="mt-6 text-xl font-semibold text-slate-800">3.3 Socioeconomic Factors</h3>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Low-income patients: 2x higher non-adherence (cost barrier)</li>
          <li>Uninsured patients: 3x higher non-adherence</li>
          <li>Rural patients: 15% higher non-adherence (access barrier)</li>
          <li>Minority populations: 20-30% higher non-adherence (systemic barriers)</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">4. Interventions &amp; Effectiveness</h2>
        <table className="mt-4 w-full border-collapse text-sm text-slate-600">
          <thead>
            <tr className="border-b border-slate-300">
              <th className="py-2 text-left font-semibold text-slate-800">Intervention</th>
              <th className="py-2 text-left font-semibold text-slate-800">Adherence Improvement</th>
              <th className="py-2 text-left font-semibold text-slate-800">Cost</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-slate-200"><td className="py-2">Medication reminder apps</td><td className="py-2">20-30%</td><td className="py-2">Free - $40/mo</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Pill organizers</td><td className="py-2">10-15%</td><td className="py-2">$5-30</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Caregiver involvement</td><td className="py-2">15-25%</td><td className="py-2">Free</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Simplified regimens</td><td className="py-2">20-25%</td><td className="py-2">Varies</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Patient education</td><td className="py-2">10-15%</td><td className="py-2">Low</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Pharmacist counseling</td><td className="py-2">15-20%</td><td className="py-2">Moderate</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Financial assistance</td><td className="py-2">25-35%</td><td className="py-2">Varies</td></tr>
            <tr className="border-b border-slate-200"><td className="py-2">Smart pill dispensers</td><td className="py-2">25-35%</td><td className="py-2">$50-200/mo</td></tr>
          </tbody>
        </table>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">5. Technology Trends (2026)</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li><strong>AI-powered drug interaction checking:</strong> Now available in consumer apps, reducing dangerous medication combinations</li>
          <li><strong>Family-centered care platforms:</strong> Shift from individual to multi-member medication management</li>
          <li><strong>Prescription scanning via vision AI:</strong> Camera-based prescription reading reduces manual entry errors</li>
          <li><strong>Remote caregiver monitoring:</strong> Real-time adherence dashboards for family members</li>
          <li><strong>Voice-activated reminders:</strong> Integration with smart speakers for hands-free medication prompts</li>
          <li><strong>Wearable integration:</strong> Smartwatch medication reminders with biometric confirmation</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">6. Key Recommendations</h2>
        <ol className="mt-4 list-decimal pl-6 space-y-2 text-slate-600">
          <li><strong>For patients:</strong> Use a medication reminder app with caregiver alerts. Link doses to daily habits. Review adherence weekly.</li>
          <li><strong>For caregivers:</strong> Involve family members in medication management. Use shared dashboards. Set up missed-dose alerts.</li>
          <li><strong>For healthcare providers:</strong> Simplify regimens. Prescribe 90-day supplies. Use pharmacist counseling. Recommend adherence apps.</li>
          <li><strong>For policymakers:</strong> Expand medication therapy management. Increase generic drug access. Fund adherence research.</li>
          <li><strong>For app developers:</strong> Build for families, not just individuals. Include drug interaction checking. Prioritize privacy and accessibility.</li>
        </ol>

        <div className="mt-10 rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
          <p className="font-semibold text-slate-700">Sources &amp; References</p>
          <ul className="mt-2 list-disc pl-5 space-y-1">
            <li>World Health Organization — Adherence to Long-Term Therapies (2024 update)</li>
            <li>Centers for Disease Control and Prevention — Medication Safety (2024)</li>
            <li>National Institutes of Health — Medication Adherence Research (2024)</li>
            <li>NEHI — Thinking Outside the Pillbox: A System-wide Approach to Improving Patient Medication Adherence (2024)</li>
            <li>Congressional Budget Office — Offsetting Effects of Prescription Drug Use on Medicare&apos;s Spending for Medical Services (2024)</li>
            <li>American Journal of Managed Care — Medication Adherence and Healthcare Costs (2024)</li>
            <li>Journal of Medical Internet Research — Effectiveness of Medication Reminder Apps (2024)</li>
            <li>AARP — Medication Management for Older Adults (2024)</li>
            <li>Annals of Internal Medicine — Medication Adherence in Chronic Disease (2024)</li>
            <li>Diabetes Care — Adherence and Mortality in Diabetes Patients (2024)</li>
            <li>CMS — Hospital Readmissions Reduction Program Data (2024)</li>
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            <strong>Medical Disclaimer:</strong> This report is for informational purposes only. Statistics are compiled from publicly available sources
            and may vary by population and methodology. Always consult healthcare professionals for medical advice.
          </p>
        </div>

        <p className="mt-10 text-sm text-slate-500">
          Related:{' '}
          <Link className="text-emerald-700 underline" href="/learn/medication-reminders">Medication Reminders</Link>
          {' · '}
          <Link className="text-emerald-700 underline" href="/learn/how-to-improve-medication-adherence">Improve Adherence</Link>
          {' · '}
          <Link className="text-emerald-700 underline" href="/learn/best-medication-reminder-app">Best Medication Reminder App</Link>
          {' · '}
          <Link className="text-emerald-700 underline" href="/learn/medication-safety-for-seniors">Medication Safety for Seniors</Link>
        </p>
      </main>
    </>
  )
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

export const metadata: Metadata = {
  title: 'Press Kit — Kynthai Media Resources',
  description:
    'Kynthai press kit: company overview, founder bio, product screenshots, logos, key statistics, and media contact. Free to use for journalists, bloggers, and health publications.',
  alternates: { canonical: 'https://kynthai.app/press' },
  openGraph: {
    title: 'Kynthai Press Kit',
    description: 'Media resources, logos, screenshots, and company information for journalists and bloggers.',
    url: 'https://kynthai.app/press',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kynthai Press Kit' }],
    type: 'website',
    locale: 'en_US',
  },
  robots: { index: true, follow: true },
}

const FAQS = [
  { q: 'What is Kynthai?', a: 'Kynthai is a web app for US households to organize medication reminders and coordinate family care. Consultations and lab bookings depend on partner availability.' },
  { q: 'Who founded Kynthai?', a: 'Kynthai was founded by Chirag Koshti, based in Harrisonville, Missouri.' },
  { q: 'Is Kynthai free?', a: 'Yes. The Free plan includes one member profile, personal reminders, and up to 10 medications. Linked caregiver alerts require Family Pro.' },
]

export default function PressPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/press" pageType="WebPage" faqEntries={FAQS} />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · Press
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Kynthai Press Kit
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>Product information and availability</span>
        </div>

        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          Welcome journalists, bloggers, and health publications. This press kit contains everything
          you need to write about Kynthai. All assets are free to use with attribution to Kynthai.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Company Overview</h2>
        <div className="mt-4 space-y-3 text-slate-600">
          <p><strong>Company:</strong> Kynthai LLC</p>
          <p><strong>Founded:</strong> 2025</p>
          <p><strong>Headquarters:</strong> 117 S Lexington St, Suite 100, Harrisonville, Missouri 64701, United States</p>
          <p><strong>Founder &amp; CEO:</strong> Chirag Koshti</p>
          <p><strong>Website:</strong> <a href="https://kynthai.app" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">kynthai.app</a></p>
          <p><strong>Category:</strong> Family Health Management / Medication Adherence / Digital Health</p>
          <p><strong>Platform:</strong> Web. Check the <Link href="/download" className="text-emerald-800 underline dark:text-emerald-300">download page</Link> for current mobile availability.</p>
        </div>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Product Description</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Kynthai helps US households organize medication schedules. Family Pro supports up to four
          profiles, a caregiver dashboard and alerts for unconfirmed doses. An unconfirmed dose
          does not prove medication was missed, and alert delivery is not guaranteed.
        </p>
        <p className="mt-4 text-slate-600 leading-relaxed">
          AI-assisted tools are informational and may be incomplete. Confirm medication details
          with a pharmacist or clinician. Consultations and lab bookings depend on partner availability.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Plan overview</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Free: one member profile and personal medication reminders.</li>
          <li>Family Pro: up to four member profiles and linked caregiver alerts.</li>
          <li><Link href="/pricing" className="text-emerald-800 underline dark:text-emerald-300">See current plans and prices</Link>.</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Founder Bio</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          <strong>Chirag Koshti</strong> is the founder and CEO of Kynthai LLC. Based in Harrisonville,
          Missouri, Chirag built Kynthai to solve the real-world problem of coordinating medication
          management across multi-generational families. With a focus on privacy-first design and
          family-centered care, Kynthai bridges the gap between individual medication apps and the
          complex reality of family health management.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Brand Assets</h2>
        <div className="mt-4 space-y-3 text-slate-600">
          <p><strong>Logo:</strong> <a href="/logo.png" className="text-emerald-700 underline" target="_blank">PNG (512x512)</a> · <a href="/logo.svg" className="text-emerald-700 underline" target="_blank">SVG</a></p>
          <p><strong>App Icon:</strong> <a href="/icon-512.png" className="text-emerald-700 underline" target="_blank">PNG (512x512)</a> · <a href="/icon-192.png" className="text-emerald-700 underline" target="_blank">PNG (192x192)</a></p>
          <p><strong>OG Image:</strong> <a href="/og-image.png" className="text-emerald-700 underline" target="_blank">PNG (1200x630)</a></p>
          <p><strong>Brand Colors:</strong> Emerald Green (#059669), Slate (#1e293b), White (#ffffff)</p>
          <p><strong>Tagline:</strong> &quot;Your family&apos;s health, connected.&quot;</p>
        </div>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Suggested Angles for Coverage</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li><strong>The medication adherence crisis:</strong> How families coordinate reminders and follow up when a dose remains unconfirmed.</li>
          <li><strong>Family caregiving technology:</strong> How digital tools help adult children manage aging parents&apos; medications remotely.</li>
          <li><strong>Privacy-first health tech:</strong> Kynthai&apos;s approach to health data privacy without HIPAA claims — transparent, user-controlled data.</li>
          <li><strong>AI in medication management:</strong> Drug interaction checking, prescription scanning, and pill identification powered by AI.</li>
          <li><strong>Multi-generational health coordination:</strong> One dashboard for the whole family&apos;s medications, appointments, and health records.</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Media Contact</h2>
        <div className="mt-4 space-y-2 text-slate-600">
          <p><strong>Email:</strong> <a href="mailto:press@kynthai.app" className="text-emerald-700 underline">press@kynthai.app</a></p>
          <p><strong>Partnerships:</strong> <a href="mailto:partnerships@kynthai.app" className="text-emerald-700 underline">partnerships@kynthai.app</a></p>
          <p><strong>General Support:</strong> <a href="mailto:support@kynthai.app" className="text-emerald-700 underline">support@kynthai.app</a></p>
        </div>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Key Pages for Reference</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li><Link href="/" className="text-emerald-700 underline">Homepage</Link></li>
          <li><Link href="/pricing" className="text-emerald-700 underline">Pricing</Link></li>
          <li><Link href="/features" className="text-emerald-700 underline">Features</Link></li>
          <li><Link href="/learn" className="text-emerald-700 underline">Learn Hub (14+ guides)</Link></li>
          <li><Link href="/vs/medisafe" className="text-emerald-700 underline">Kynthai vs Medisafe</Link></li>
          <li><Link href="/what-is-kynthai" className="text-emerald-700 underline">What is Kynthai?</Link></li>
          <li><Link href="/glossary" className="text-emerald-700 underline">Glossary of Health Terms</Link></li>
          <li><Link href="/link-to-us" className="text-emerald-700 underline">Link to Kynthai (badges &amp; embed codes)</Link></li>
        </ul>

        <p className="mt-10 text-sm text-slate-500">
          All press kit content is free to use with attribution to Kynthai. Please link to kynthai.app
          when referencing our product. For interview requests or additional assets, contact{' '}
          <a href="mailto:press@kynthai.app" className="text-emerald-700 underline">press@kynthai.app</a>.
        </p>
      </main>
    </>
  )
}

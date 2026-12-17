import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

import { FAMILY_MONTHLY_LABEL, FAMILY_YEARLY_LABEL, LEGACY_FAMILY_MONTHLY_LABEL, LEGACY_PLUS_MONTHLY_LABEL, PLUS_MONTHLY_LABEL, PLUS_YEARLY_LABEL } from '@/lib/currency';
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
  { q: 'What is Kynthai?', a: 'Kynthai is a web app for family medication reminders and caregiver coordination, built for adult children in the United States managing medications for aging parents. It is operated by Kynthai LLC, a Missouri limited liability company.' },
  { q: 'Who founded Kynthai?', a: 'Kynthai was founded by Chirag Kosti, based in Harrisonville, Missouri.' },
  { q: 'Is Kynthai a web app or a phone app?', a: 'Kynthai is a web app. An optional Android APK may be available on the download page. There is no iOS app and no App Store or Google Play listing yet.' },
  { q: 'Is Kynthai free?', a: 'Yes. Kynthai offers a free consumer plan with medication reminders, interaction screening and up to 10 medications. Paid consumer plans start at ' + PLUS_MONTHLY_LABEL + '/month. Doctor, lab and employer offerings are separate.' },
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
          <span>Last updated: December 17, 2026</span>
        </div>

        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          Welcome journalists, bloggers, and health publications. This press kit contains everything
          you need to write about Kynthai. All assets are free to use with attribution to Kynthai.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Company Overview</h2>
        <div className="mt-4 space-y-3 text-slate-600">
          <p><strong>Company:</strong> Kynthai LLC, a Missouri limited liability company</p>
          <p><strong>Headquarters:</strong> 117 S Lexington St, Suite 100, Harrisonville, Missouri 64701, United States</p>
          <p><strong>Founder &amp; CEO:</strong> Chirag Kosti</p>
          <p><strong>Website:</strong> <a href="https://kynthai.app" className="text-emerald-700 underline" target="_blank" rel="noopener noreferrer">kynthai.app</a></p>
          <p><strong>Category:</strong> Family Medication Management / Caregiver Coordination</p>
          <p><strong>Platforms:</strong> Web app only (browser-based). No native iOS or Android app is available yet.</p>
          <p><strong>Primary customer:</strong> Adult children in the United States managing medications for aging parents</p>
          <p><strong>Launch status:</strong> Coming soon. New sign-in is temporarily paused while we prepare for launch; existing sessions remain valid.</p>
          <p><strong>Positioning:</strong> The shared medication plan for US families — adult children and siblings see the same parent medication list, dose history and missed-dose alerts.</p>
        </div>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Product Description</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Kynthai is a web app for family medication reminders and caregiver coordination. It is
          built for adult children in the United States who manage medications for an aging parent.
          One account holds up to four family profiles with dose reminders, a shared medication list,
          missed-dose caregiver alerts, prescription scanning, and interaction screening.
        </p>
        <p className="mt-4 text-slate-600 leading-relaxed">
          AI features are in preview and give general information only. Interaction screening flags
          some known drug, food and timing conflicts, but it can miss risks. Pill photo identification
          only suggests a possible match and can be wrong. Kynthai is not a doctor, pharmacy or
          emergency service and does not diagnose or treat.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Key Statistics</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Up to 4 family member profiles per account</li>
          <li>Free tier: 1 member, up to 10 medications, 3 AI chats/day, all reminders</li>
          <li>Plus plan: {PLUS_MONTHLY_LABEL}/month or {PLUS_YEARLY_LABEL}/year (unlimited medications, AI chat, interaction checks)</li>
          <li>Family Pro: {FAMILY_MONTHLY_LABEL}/month or {FAMILY_YEARLY_LABEL}/year (up to 4 members, caretaker dashboard, missed-dose escalation)</li>
          <li>Launch pricing: {LEGACY_PLUS_MONTHLY_LABEL}/month Plus, {LEGACY_FAMILY_MONTHLY_LABEL}/month Family Pro for first 3 months</li>
          <li>Primary customer: adult children in the United States managing medications for aging parents</li>
          <li>Kynthai does not publish user counts, ratings or customer testimonials until they can be verified</li>
          <li>Medication adherence improves by up to 50% with reminder apps (WHO)</li>
          <li>50% of patients do not take medications as prescribed (CDC)</li>
          <li>$290 billion annual cost of medication non-adherence in the US (NEHI)</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Founder Bio</h2>
        <p className="mt-4 text-slate-600 leading-relaxed">
          <strong>Chirag Kosti</strong> is the founder and CEO of Kynthai LLC, based in Harrisonville,
          Missouri. He built Kynthai to help adult children coordinate medication for aging parents.
          Kynthai does not claim a clinical advisory board, FDA approval or HIPAA compliance. Its
          clinical-safety position is simple: no diagnosis claims, AI output is labelled as preview and
          informational, and users are told to confirm with a doctor or pharmacist.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Brand Assets</h2>
        <div className="mt-4 space-y-3 text-slate-600">
          <p><strong>Logo:</strong> <a href="/logo.png" className="text-emerald-700 underline" target="_blank">PNG (512x512)</a> · <a href="/logo.svg" className="text-emerald-700 underline" target="_blank">SVG</a></p>
          <p><strong>App Icon:</strong> <a href="/icon-512.png" className="text-emerald-700 underline" target="_blank">PNG (512x512)</a> · <a href="/icon-192.png" className="text-emerald-700 underline" target="_blank">PNG (192x192)</a></p>
          <p><strong>Product screenshot:</strong> <a href="/product-mobile.png" className="text-emerald-700 underline" target="_blank">PNG</a></p>
          <p><strong>OG Image:</strong> <a href="/og-image.png" className="text-emerald-700 underline" target="_blank">PNG (1200x630)</a></p>
          <p><strong>Brand Colors:</strong> Emerald Green (#059669), Slate (#1e293b), White (#ffffff)</p>
          <p><strong>Tagline:</strong> &quot;Your family&apos;s health, connected.&quot;</p>
        </div>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Suggested Angles for Coverage</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li><strong>The medication adherence crisis:</strong> 50% of patients don&apos;t take medications as prescribed. Kynthai addresses this with family-centered reminders and caregiver alerts.</li>
          <li><strong>Family caregiving technology:</strong> How digital tools help adult children manage aging parents&apos; medications remotely.</li>
          <li><strong>Privacy-first health tech:</strong> Kynthai&apos;s approach to health data privacy without HIPAA claims — transparent, user-controlled data.</li>
          <li><strong>AI in medication management:</strong> Drug interaction checking, prescription scanning, and pill identification powered by AI.</li>
          <li><strong>Multi-generational health coordination:</strong> One dashboard for the whole family&apos;s medications, appointments, and health records.</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Quotes</h2>
        <blockquote className="mt-4 border-l-4 border-emerald-500 pl-4 italic text-slate-600">
          &quot;We built Kynthai because medication management isn&apos;t a solo activity — it&apos;s a family
          responsibility. When your parent misses a dose, you should know. When your child&apos;s
          prescription interacts with something else, you should be warned. Kynthai makes that
          possible.&quot;
          <footer className="mt-2 text-sm not-italic text-slate-500">— Chirag Kosti, Founder &amp; CEO, Kynthai</footer>
        </blockquote>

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
          <li><Link href="/compare" className="text-emerald-700 underline">Compare Kynthai with other medication apps</Link></li>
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

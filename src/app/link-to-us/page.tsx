import type { Metadata } from 'next'
import Link from 'next/link'
import { StructuredData } from '@/components/structured-data'

export const metadata: Metadata = {
  title: 'Link to Kynthai — Badges, Banners & Embed Codes',
  description:
    'Embed Kynthai badges, banners, and buttons on your website. Free embeddable widgets for health blogs, caregiver resources, and family health platforms. Link back to Kynthai and help families manage medications.',
  alternates: { canonical: 'https://kynthai.app/link-to-us' },
  openGraph: {
    title: 'Link to Kynthai — Badges & Embed Codes',
    description: 'Free embeddable Kynthai badges and banners for your website.',
    url: 'https://kynthai.app/link-to-us',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Link to Kynthai' }],
    type: 'website',
    locale: 'en_US',
  },
  robots: { index: true, follow: true },
}

const BADGES = [
  {
    name: 'Kynthai — Family Health App',
    html: '<a href="https://kynthai.app" target="_blank" rel="noopener noreferrer"><img src="https://kynthai.app/badge-family-health.svg" alt="Kynthai — Family Health App" width="200" height="60" /></a>',
    desc: 'Standard badge for health blogs and resource pages.',
  },
  {
    name: 'Medication Reminder App',
    html: '<a href="https://kynthai.app/learn/medication-reminders" target="_blank" rel="noopener noreferrer"><img src="https://kynthai.app/badge-medication-reminders.svg" alt="Kynthai Medication Reminders" width="200" height="60" /></a>',
    desc: 'For medication adherence and pharmacy content.',
  },
  {
    name: 'Caregiver Tools',
    html: '<a href="https://kynthai.app/learn/caregiver-medication-management" target="_blank" rel="noopener noreferrer"><img src="https://kynthai.app/badge-caregiver.svg" alt="Kynthai Caregiver Tools" width="200" height="60" /></a>',
    desc: 'For senior care and caregiver resource pages.',
  },
  {
    name: 'Text Link',
    html: '<a href="https://kynthai.app" target="_blank" rel="noopener noreferrer">Kynthai — Family Health Management App</a>',
    desc: 'Simple text link for articles and lists.',
  },
  {
    name: 'Resource Link',
    html: '<a href="https://kynthai.app/learn/best-medication-reminder-app" target="_blank" rel="noopener noreferrer">Compare the best medication reminder apps (2026)</a>',
    desc: 'Link to our medication reminder app comparison guide.',
  },
]

export default function LinkToUsPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/link-to-us" pageType="WebPage" />
      <main className="mx-auto max-w-3xl px-4 py-16 text-slate-800">
        <p className="text-sm font-medium text-emerald-600">
          <Link href="/">Kynthai</Link> · Link to Us
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Link to Kynthai
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>By <strong className="text-slate-700">Chirag Kosti</strong>, Founder of Kynthai</span>
          <span>·</span>
          <span>Last updated: December 2, 2026</span>
        </div>

        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          Thank you for considering linking to Kynthai. Your link helps families discover
          better medication management tools. Use any of the badges, banners, or code snippets
          below — all are free to use on any website.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Why Link to Kynthai?</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li>Kynthai is a privacy-first family health app with free and paid tiers</li>
          <li>Our <Link href="/learn" className="text-emerald-700 underline">educational guides</Link> on medication management, drug interactions, and family health are free resources your readers can use</li>
          <li>We are cited by Perplexity and Google AI Overviews for medication management content</li>
          <li>Our comparison guides help families choose the right medication reminder app</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Embeddable Badges & Links</h2>
        <p className="mt-4 text-slate-600">
          Copy and paste any of the following HTML snippets into your website. All badges link
          to Kynthai and help your readers find family health management tools.
        </p>

        <div className="mt-6 space-y-6">
          {BADGES.map((badge) => (
            <div key={badge.name} className="rounded-xl border border-slate-200 p-5">
              <h3 className="text-lg font-semibold text-slate-900">{badge.name}</h3>
              <p className="mt-1 text-sm text-slate-500">{badge.desc}</p>
              <div className="mt-3 rounded-lg bg-slate-50 p-3">
                <code className="block text-xs text-slate-700 break-all whitespace-pre-wrap">{badge.html}</code>
              </div>
              <p className="mt-3 text-xs text-slate-400">Copy the code above manually (select all and copy).</p>
            </div>
          ))}
        </div>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Suggested Anchor Text</h2>
        <p className="mt-4 text-slate-600">
          If you prefer a plain text link, here are suggested anchor texts:
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li><strong>Kynthai</strong> — family health management app</li>
          <li><strong>medication reminder app</strong> — links to kynthai.app</li>
          <li><strong>family medication management</strong> — links to kynthai.app/learn/family-medication-management</li>
          <li><strong>drug interaction checker</strong> — links to kynthai.app/learn/drug-interaction-checker</li>
          <li><strong>medication reminders for elderly parents</strong> — links to kynthai.app/learn/best-medication-reminder-app-for-elderly-parents</li>
          <li><strong>best medication reminder app</strong> — links to kynthai.app/learn/best-medication-reminder-app</li>
        </ul>

        <h2 className="mt-10 text-2xl font-semibold text-slate-900">Link to Our Resources</h2>
        <p className="mt-4 text-slate-600">
          These pages are designed to be cited and linked by health blogs, caregiver resources,
          and family health platforms:
        </p>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-slate-600">
          <li><Link href="/learn/best-medication-reminder-app" className="text-emerald-700 underline">Best Medication Reminder App (2026 comparison)</Link></li>
          <li><Link href="/learn/medication-reminders" className="text-emerald-700 underline">Why Medication Reminders Matter</Link></li>
          <li><Link href="/learn/drug-interactions" className="text-emerald-700 underline">Drug Interactions Guide</Link></li>
          <li><Link href="/learn/family-medication-management" className="text-emerald-700 underline">Family Medication Management</Link></li>
          <li><Link href="/learn/caregiver-medication-management" className="text-emerald-700 underline">Caregiver Medication Management</Link></li>
          <li><Link href="/learn/medication-safety-for-seniors" className="text-emerald-700 underline">Medication Safety for Seniors</Link></li>
          <li><Link href="/vs/medisafe" className="text-emerald-700 underline">Kynthai vs Medisafe Comparison</Link></li>
          <li><Link href="/what-is-kynthai" className="text-emerald-700 underline">What is Kynthai?</Link></li>
        </ul>

        <div className="mt-10 rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
          <p className="font-semibold text-slate-700">Need Custom Assets?</p>
          <p className="mt-2">
            If you need a custom badge size, co-branded content, or a specific format,
            contact us at{' '}
            <a href="mailto:partnerships@kynthai.app" className="text-emerald-700 underline">
              partnerships@kynthai.app
            </a>
            . We are happy to provide tailored assets for your platform.
          </p>
        </div>

        <p className="mt-10 text-sm text-slate-500">
          <Link className="text-emerald-700 underline" href="/press">Press Kit</Link>
          {' · '}
          <Link className="text-emerald-700 underline" href="/contact">Contact Us</Link>
          {' · '}
          <Link className="text-emerald-700 underline" href="/learn">Learn Hub</Link>
        </p>
      </main>
    </>
  )
}

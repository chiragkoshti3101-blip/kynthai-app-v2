'use client';

import * as React from 'react';

import { ContactEmail, ContactEmailText } from '@/components/kynthai/contact-email';
import Link from 'next/link';
import { KynthaiBrand } from './logo';
import { Mail, ShieldCheck, HeartPulse, Twitter, Instagram, Linkedin, Youtube } from 'lucide-react';
import { isSignInDisabled } from '@/lib/signin-pause';

/* ------------------------------------------------------------------ */
/* LandingFooter — site footer with navigation links (client island)  */
/* ------------------------------------------------------------------ */
export function LandingFooter() {
  const signInPaused = isSignInDisabled();
  const socials: Array<{ label: string; icon: typeof Twitter; href: string }> = [
  // Add official profiles here when accounts are live
];

  return (
    <footer className="border-t border-border/60 bg-muted/30">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid gap-6 sm:gap-6 md:gap-6 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="border-b border-border/40 pb-6 md:border-0 md:pb-0">
            <Link href="/" aria-label="Kynthai home" className="inline-flex min-h-11 items-center rounded-md px-1 -mx-1"><KynthaiBrand /></Link>
            <p className="mt-3 max-w-xs text-sm text-muted-foreground">
              Medication reminders and caregiver coordination for families caring for aging
              parents. Kynthai is a web app.
            </p>
            <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Privacy-first · Secure billing
            </div>
            <p className="mt-2 max-w-xs text-[0.6875rem] leading-relaxed text-muted-foreground">
              Kynthai is a web app today. There is no App Store or Google Play listing yet. Not a
              licensed medical provider. Email{' '}
              <ContactEmailText address="support@kynthai.app" className="inline-flex min-h-11 items-center" /> for support.
            </p>
            <a
              href="mailto:privacy@kynthai.app"
              className="mt-3 inline-flex min-h-11 min-w-11 items-center gap-1.5 py-2 -my-2 text-xs font-medium text-emerald-600 transition-colors hover:text-emerald-700"
            >
              <Mail className="h-3.5 w-3.5" />
              privacy@kynthai.app
            </a>
            {/* Social icons */}
            <div className="mt-4 flex items-center gap-3">
              {socials.map(s => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:text-foreground hover:border-foreground/20"
                  aria-label={s.label}
                >
                  <s.icon className="h-4 w-4" />
                </a>
              ))}
            
              {/* Directory trust badges.

                  BUG(iOS blink): these two images are third-party and fail
                  intermittently (observed 504s on both). An <img> that fails
                  leaves a broken-image glyph, and when the request later
                  succeeds the swap repaints — on iOS that reads as the page
                  blinking. Worse, a late image forces a reflow of the footer
                  row, so the whole viewport shifts.

                  Fix: they now render nothing until they have actually decoded,
                  and stay absent if they fail. The link keeps its tap target and
                  accessible name either way, so the badge is a bonus rather than
                  something that can break the page. Decoding is also moved off
                  the main thread and deferred until the footer is near the
                  viewport, which keeps it out of the critical path. */}
              <DirectoryBadge
                href="https://www.appgeolist.com"
                label="AppGeoList"
                src="https://www.appgeolist.com/assets/badge-light.svg"
                alt="Listed on AppGeoList"
                width={24}
                height={24}
              />
              <DirectoryBadge
                href="https://smollaunch.com/products/kynthai-1/submissions/new"
                label="SmolLaunch"
                src="https://smollaunch.com/badges/featured.svg"
                alt="Featured on SmolLaunch"
                width={44}
                height={12}
              />
            </div>
          </div>

          {/* Product */}
          <FooterColumn
            title="Product"
            links={[
              ...(signInPaused ? [] : [{ label: 'Open web app', href: '/download' }]),
              { label: 'Pricing', href: '/pricing' },
              { label: 'Features', href: '/features' },
              { label: 'Medication Reminders', href: '/features/medication-reminders' },
              { label: 'How It Works', href: '/#how-it-works' },
              { label: 'FAQ', href: '/faq' },
              ...(signInPaused ? [] : [{ label: 'Family Portal', href: '/login' }]),
              { label: 'Medical disclaimer', href: '/medical-disclaimer' },
            ]}
          />

          {/* Learn */}
          <FooterColumn
            title="Learn"
            links={[
              { label: 'Best Medication Reminder App', href: '/learn/best-medication-reminder-app' },
              { label: 'For Elderly Parents', href: '/learn/best-medication-reminder-app-for-elderly-parents' },
              { label: 'Medication Adherence', href: '/learn/how-to-improve-medication-adherence' },
              { label: 'Drug Interactions', href: '/learn/drug-interactions' },
              { label: 'Family Health Management', href: '/learn/family-health-management' },
              { label: 'Free Medication Reminder App', href: '/learn/free-medication-reminder-app' },
              { label: 'Sharing Care with Siblings', href: '/learn/sharing-medication-care-with-siblings' },
              { label: 'Managing Medicines Remotely', href: '/learn/remote-parent-medication-management' },
              { label: 'Missed-dose Alerts', href: '/learn/missed-dose-alerts-for-family-caregivers' },
              { label: 'All articles', href: '/learn' },
            ]}
          />

          {/* Compare */}
          <FooterColumn
            title="Compare"
            links={[
              { label: 'Kynthai vs Medisafe', href: '/vs/medisafe' },
              { label: 'Kynthai vs MyTherapy', href: '/vs/mytherapy' },
              { label: 'Kynthai vs Pill Reminder', href: '/vs/pill-reminder' },
              { label: 'Kynthai vs EveryDose', href: '/vs/everydose' },
              { label: 'Kynthai vs Caring Village', href: '/vs/caring-village' },
              { label: 'Kynthai vs Apple Health', href: '/vs/apple-health-medications' },
              { label: 'All comparisons', href: '/compare' },
            ]}
          />

          {/* Optional partner services */}
          <FooterColumn
            title="Doctors, labs & employers"
            links={[
              { label: 'Partner and employer plans', href: '/pricing' },
              { label: 'Doctor consultations', href: '/features/doctor-consultations' },
              { label: 'Lab test booking', href: '/features/lab-booking' },
              ...(signInPaused
                ? []
                : [
                    { label: 'Doctor portal', href: '/login' },
                    { label: 'Lab portal', href: '/login' },
                  ]),
              { label: 'Press kit', href: '/press' },
              { label: 'About Kynthai', href: '/about' },
            ]}
          />

          {/* Company */}
          <FooterColumn
            title="Company"
            links={[
              { label: 'Privacy Policy', href: '/privacy' },
              { label: 'Terms of Service', href: '/terms' },
              { label: 'Refund & Cancellation', href: '/refund-cancellation' },
              { label: 'Grievance', href: '/grievance' },
              { label: 'Cookie Policy', href: '/cookies' },
              { label: 'Data Subject Rights (CCPA)', href: '/ccpa' },
              { label: 'Accessibility', href: '/accessibility' },
              { label: 'Medical Disclaimer', href: '/medical-disclaimer' },
            ]}
          />
        </div>

        <div className="mt-6 flex flex-col items-start justify-between gap-4 border-t border-border/60 pt-4 text-xs text-muted-foreground sm:flex-row sm:items-start">
          <div className="space-y-1 flex-1 min-w-0">
            <p suppressHydrationWarning>© {new Date().getFullYear()} Kynthai LLC. All rights reserved.</p>
            <p className="text-[0.75rem] leading-relaxed">
              Kynthai LLC · 117 S Lexington St, Suite 100, Harrisonville, Missouri 64701, United States
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-medium text-emerald-700 dark:text-emerald-300">
              For US families caring for aging parents
            </span>
            <p className="flex items-center gap-1.5">
              Made with <HeartPulse className="h-3 w-3 text-emerald-600" /> for healthier families.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

type FooterLink =
  | { label: string; href: string; onClick?: never }
  | { label: string; href?: never; onClick: () => void };

function FooterColumn({ title, links }: { title: string; links: FooterLink[] }) {
  return (
    <nav aria-label={title}>
      <p className="text-xs font-semibold uppercase tracking-wider text-foreground/80">{title}</p>
      <ul className="mt-2.5 space-y-1.5" role="list">
        {links.map(l => (
          <li key={l.label}>
            {l.href ? (
              <Link
                href={l.href}
                className="inline-flex min-h-11 min-w-11 items-center py-1.5 -my-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {l.label}
              </Link>
            ) : (
              <button
                onClick={l.onClick}
                className="inline-flex min-h-11 items-center py-1.5 -my-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                type="button"
              >
                {l.label}
              </button>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* DirectoryBadge — a third-party directory badge that cannot blink    */
/* the page                                                            */
/* ------------------------------------------------------------------ */

/**
 * Renders a directory badge link whose image is only shown once it has loaded
 * successfully. Until then (and forever, if it 504s) the link renders as an
 * empty, correctly-sized tap target with its accessible name, so a flaky
 * third-party host can never produce a broken-image glyph, a late reflow, or a
 * repaint on iOS.
 */
function DirectoryBadge({
  href, label, src, alt, width, height,
}: {
  href: string
  label: string
  src: string
  alt: string
  width: number
  height: number
}) {
  const [loaded, setLoaded] = React.useState(false)

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:text-foreground hover:border-foreground/20"
      aria-label={label}
    >
      {/* Reserve exactly the final footprint so nothing shifts when it appears. */}
      <span
        style={{ width, height, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
      >
        {loaded ? (
          <img
            src={src}
            alt={alt}
            width={width}
            height={height}
            decoding="async"
            /* Only mount once it has decoded, then never swap again. */
            onLoad={() => setLoaded(true)}
            style={{ display: 'block' }}
          />
        ) : (
          <img
            src={src}
            alt=""
            width={width}
            height={height}
            loading="lazy"
            decoding="async"
            /* The visible copy is mounted by the onLoad above; this one is the
               hidden probe whose failure we silently absorb. */
            style={{ display: 'none' }}
            onLoad={() => setLoaded(true)}
            onError={() => setLoaded(false)}
          />
        )}
      </span>
    </a>
  )
}

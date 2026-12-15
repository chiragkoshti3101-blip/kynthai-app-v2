'use client';

import React from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { COMPANY } from '@/lib/company';
import { ShieldCheck, User, HeartPulse, Building2, Globe, CheckCircle2 } from 'lucide-react';

/**
 * CredibilityProof — founder, clinical safety, privacy, company facts and
 * honest proof status. It states only facts that can be checked on this site
 * or in public records. It does not show user counts, ratings or testimonials
 * until those can be verified.
 */
export function CredibilityProof() {
  const pillars = [
    {
      icon: User,
      title: 'Founder',
      lines: [
        `${COMPANY.founder}, ${COMPANY.founderTitle}, founded Kynthai in 2025.`,
        'He writes the product guides and answers support email.',
      ],
    },
    {
      icon: HeartPulse,
      title: 'Clinical safety',
      lines: [
        'Kynthai is not a doctor, pharmacy, hospital or emergency service.',
        'Clinicians listed on partner pages, when available, are reviewed before listing. They stay responsible for their own licences.',
        'We do not claim a clinical advisory board or FDA approval.',
      ],
    },
    {
      icon: ShieldCheck,
      title: 'Privacy',
      lines: [
        'Kynthai is not a HIPAA-covered entity and does not claim HIPAA compliance.',
        'TLS 1.3 in transit. Uploaded documents and prescription images use AES-256-GCM at rest.',
        'We do not sell health data. You can request export or deletion.',
      ],
    },
    {
      icon: Building2,
      title: 'Company',
      lines: [
        `${COMPANY.legalName}, a ${COMPANY.entityType}.`,
        COMPANY.address,
        `Launch market: ${COMPANY.market}.`,
      ],
    },
  ];

  const verifiable = [
    { label: 'Pricing and plan limits', href: '/pricing' },
    { label: 'Privacy Policy', href: '/privacy' },
    { label: 'Terms of Service', href: '/terms' },
    { label: 'Medical Disclaimer', href: '/medical-disclaimer' },
    { label: 'About the company', href: '/about' },
    { label: 'Press kit', href: '/press' },
  ];

  return (
    <section
      aria-labelledby="credibility-heading"
      className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16"
    >
      <div className="mx-auto max-w-2xl text-center">
        <Badge
          variant="secondary"
          className="mb-3 border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
        >
          Who is behind Kynthai
        </Badge>
        <h2 id="credibility-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
          Company facts and <span className="text-emerald-600">proof you can check</span>
        </h2>
        <p className="mt-3 text-sm text-muted-foreground sm:text-base">
          Kynthai is a new product. We do not show user counts, ratings or testimonials until we
          can verify them. These facts can be checked today.
        </p>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {pillars.map((p) => (
          <Card key={p.title} className="border-border/60">
            <CardContent className="p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                  <p.icon className="h-5 w-5" aria-hidden />
                </div>
                <h3 className="text-base font-semibold">{p.title}</h3>
              </div>
              <ul className="mt-3 space-y-2">
                {p.lines.map((line) => (
                  <li key={line} className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 via-card to-teal-500/5 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
            <Globe className="h-5 w-5" aria-hidden />
          </div>
          <div>
            <h3 className="text-base font-semibold">
              Kynthai is a web app today — not a downloadable phone app
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Open <strong>kynthai.app</strong> in your browser. There is no App Store or Google
              Play listing yet. You can add a home screen shortcut, but closed-browser reminders
              depend on your browser and device settings.
            </p>
            <p className="mt-3 text-xs text-muted-foreground">
              Check our claims yourself:{' '}
              {verifiable.map((v, i) => (
                <span key={v.href}>
                  <Link href={v.href} className="text-emerald-700 underline dark:text-emerald-300">
                    {v.label}
                  </Link>
                  {i < verifiable.length - 1 ? ' · ' : ''}
                </span>
              ))}
              .
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

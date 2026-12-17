'use client';

import React from 'react';
import { cn } from '@/lib/utils';

import { FAMILY_MONTHLY_LABEL, PLUS_MONTHLY_LABEL } from '@/lib/currency';
export function TrustStats() {
  const stats: Array<{
    label: string;
    value: string;
    note?: string;
  }> = [
    { label: 'AI-Powered Features', value: '10', note: 'In Plus plan' },
    { label: 'Medicine Added In', value: '<30s', note: 'AI-assisted' },
    { label: 'Starting Price', value: 'Free', note: 'Free plan available' },
    { label: 'Plus', value: PLUS_MONTHLY_LABEL + '/mo', note: 'Excludes taxes' },
    { label: 'Family Pro', value: FAMILY_MONTHLY_LABEL + '/mo', note: 'Up to 4 members' },
    { label: 'Family members', value: 'Up to 4', note: 'Single dashboard' },
  ];

  return (
    <section className="relative border-y border-border/60">
      <div
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-40"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(16,185,129,0.08) 0%, rgba(16,185,129,0.075) 15%, rgba(16,185,129,0.064) 30%, rgba(16,185,129,0.05) 45%, rgba(16,185,129,0.033) 60%, rgba(16,185,129,0.019) 75%, rgba(16,185,129,0.008) 88%, rgba(16,185,129,0) 100%)',
        }}
      />
      <div className="relative mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 py-10 sm:px-6 sm:gap-5 sm:py-14 lg:grid-cols-6 lg:px-8">
        {stats.map(s => (
          <div
            key={s.label}
            className="group flex flex-col items-center rounded-2xl border border-border/50 bg-card/50 p-3 text-center transition-all duration-200 hover:border-emerald-500/25 hover:bg-emerald-500/[0.04] hover:shadow-lg hover:shadow-emerald-900/5 sm:p-5"
          >
            <div className="bg-gradient-to-br from-emerald-600 to-teal-700 bg-clip-text text-2xl font-bold text-transparent sm:text-4xl lg:text-[2.5rem]">
              {s.value}
            </div>
            <div className="mt-1 text-[0.625rem] font-semibold uppercase tracking-widest text-foreground/70 sm:mt-1.5 sm:text-[0.6875rem]">
              {s.label}
            </div>
            {s.note && (
              <div className="mt-0.5 text-[9px] font-medium text-emerald-600/90 dark:text-emerald-400/90 sm:text-[0.625rem]">
                {s.note}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

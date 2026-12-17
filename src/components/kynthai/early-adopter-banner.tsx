'use client';

import * as React from 'react';
import { Gift, Clock, Users, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

import { isSignInDisabled } from '@/lib/signin-pause';
import { FAMILY_MONTHLY_LABEL, LEGACY_FAMILY_MONTHLY_LABEL, LEGACY_PLUS_MONTHLY_LABEL, PLUS_MONTHLY_LABEL } from '@/lib/currency';
interface EarlyAdopterBannerProps {
  onGetStarted: (portal?: string) => void;
}

export function EarlyAdopterBanner({ onGetStarted }: EarlyAdopterBannerProps) {
  const signInPaused = isSignInDisabled();
  return (
    <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white">
      <div className="mx-auto max-w-7xl px-4 py-2.5 sm:px-6 sm:py-3 lg:px-8">
        <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-between sm:gap-4">
          {/* Left: Main message */}
          <div className="flex items-start gap-2.5 sm:items-center sm:gap-3 text-center sm:text-left">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/20 sm:h-10 sm:w-10">
              <Gift className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold leading-snug sm:text-base">
                {signInPaused
                  ? 'Coming soon — sign-in opens soon'
                  : <>Launch offer — Plus {LEGACY_PLUS_MONTHLY_LABEL}/mo · Family Pro {LEGACY_FAMILY_MONTHLY_LABEL}/mo for 3 months</>}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-emerald-100 sm:text-sm">
                Then {PLUS_MONTHLY_LABEL}/mo Plus · {FAMILY_MONTHLY_LABEL}/mo Family Pro · monthly billing only · renewal price shown before checkout
              </p>
            </div>
          </div>

          {/* Right: CTA */}
          <Button
            disabled={signInPaused}
            onClick={() => onGetStarted('patient')}
            size="ctaSecondary"
            className="w-full shrink-0 rounded-full bg-white text-emerald-700 shadow-sm hover:bg-emerald-50 sm:w-auto"
          >
            {signInPaused ? 'Coming soon' : <>Start Free <ChevronRight className="ml-1 h-4 w-4" /></>}
          </Button>
        </div>
      </div>
    </div>
  );
}

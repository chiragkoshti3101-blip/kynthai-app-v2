'use client';

import { Gift, Check } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FoundingWaitlistForm } from './founding-waitlist-form';

/**
 * Founding-family offer (replaces the old half-price intro pricing).
 * First 100 US families on the waitlist: priority launch access,
 * 3 months of Family Pro free at launch, personal setup help.
 * Standard pricing after that — no intro-rate doubling.
 */
export function EarlyAdopterCard({ onSelect: _onSelect }: { onSelect?: (type: 'individual' | 'family') => void }) {
  return (
    <Card className="border-2 border-emerald-500 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30">
      <CardContent className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Founding Families</h2>
              <p className="text-sm text-muted-foreground">
                First 100 US families: 3 months of Family Pro free at launch
              </p>
            </div>
          </div>
          <Badge className="bg-emerald-700 text-white">WAITLIST OPEN</Badge>
        </div>
        <div className="mb-4 space-y-2 text-sm">
          {[
            'Priority launch access before public sign-in opens',
            'Personal setup help for your parent’s medication list',
            'Standard pricing after the free period — no intro-rate doubling',
          ].map((line) => (
            <div key={line} className="flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0 text-emerald-500" />
              <span>{line}</span>
            </div>
          ))}
        </div>
        <FoundingWaitlistForm compact />
      </CardContent>
    </Card>
  );
}

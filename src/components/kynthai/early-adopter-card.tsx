'use client';

import { Gift, Users, Check, Zap } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useAppStore } from '@/lib/store';
import { formatPrice, FAMILY_MONTHLY_LABEL, LEGACY_FAMILY_MONTHLY_LABEL, LEGACY_PLUS_MONTHLY_LABEL, PLUS_MONTHLY_LABEL } from '@/lib/currency';

interface EarlyAdopterCardProps {
  onSelect: (type: 'individual' | 'family') => void;
}

// Launch offer — promotional intro pricing (no fake countdown)
// Slot tracking — uses localStorage for demo

export function EarlyAdopterCard({ onSelect }: EarlyAdopterCardProps) {
  const { currency } = useAppStore();
  const setCheckoutFounder = useAppStore(s => s.setCheckoutFounder);

  const handleSelect = (type: 'individual' | 'family') => {
    setCheckoutFounder(true);
    onSelect(type);
  };

  return (
    <Card className="border-2 border-emerald-500 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg">Launch Offer</h2>
              <p className="text-sm text-muted-foreground">
                Reduced pricing for your first 3 months
              </p>
            </div>
          </div>
          <Badge className="bg-emerald-700 text-white">SAVE MORE</Badge>
        </div>

        <div className="rounded-lg border bg-white p-4 mb-4 dark:bg-background">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-emerald-500" />
              <span className="font-semibold">Plus (one person)</span>
            </div>
            <Badge className="text-[0.625rem] bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
              Launch offer
            </Badge>
          </div>
          <div className="flex items-baseline gap-2 mb-3">
            <>
              <span className="text-3xl font-bold text-emerald-600">{LEGACY_PLUS_MONTHLY_LABEL}</span>
              <span className="text-muted-foreground">/month for 3 months</span>
            </>
          </div>
          <div className="flex flex-col gap-1 text-sm text-muted-foreground mb-3">
            <span>Then {PLUS_MONTHLY_LABEL}/month · launch offer is monthly-only</span>
            <span className="text-xs">Renews automatically at {PLUS_MONTHLY_LABEL}/month. Taxes may apply.</span>
          </div>
          <Button onClick={() => handleSelect('individual')} className="min-h-11 w-full" variant="outline">
            Choose Plus
          </Button>
        </div>

        <div className="rounded-lg border bg-white p-4 mb-4 dark:bg-background">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-500" />
              <span className="font-semibold">Family Pro (up to 4)</span>
            </div>
            <Badge className="text-[0.625rem] bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
              Launch offer
            </Badge>
          </div>
          <div className="flex items-baseline gap-2 mb-3">
            <span className="text-3xl font-bold text-emerald-600">{LEGACY_FAMILY_MONTHLY_LABEL}</span>
            <span className="text-muted-foreground">/month for 3 months</span>
          </div>
          <div className="flex flex-col gap-1 text-sm text-muted-foreground mb-3">
            <span>Then {FAMILY_MONTHLY_LABEL}/month · launch offer is monthly-only</span>
            <span className="text-xs">Renews automatically at {FAMILY_MONTHLY_LABEL}/month. Taxes may apply.</span>
          </div>
          <Button onClick={() => handleSelect('family')} className="min-h-11 w-full" variant="outline">
            Choose Family Pro
          </Button>
        </div>

        <Separator className="my-4" />
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <Check className="h-4 w-4 text-emerald-500" />
            <span>Launch offer is monthly in USD; taxes may apply at checkout</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Check className="h-4 w-4 text-emerald-500" />
            <span>Manage or cancel from your account; access continues through the current paid period</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Check className="h-4 w-4 text-emerald-500" />
            <span>Launch pricing is monthly-only; standard annual plans are separate and shown above</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Check className="h-4 w-4 text-emerald-500" />
            <span>Protected purchase with standard buyer safeguards</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

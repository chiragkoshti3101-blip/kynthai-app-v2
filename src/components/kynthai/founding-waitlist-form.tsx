'use client'

import React from 'react'
import { Button } from '@/components/ui/button'
import { CheckCircle2, Loader2 } from 'lucide-react'

/**
 * Founding-family waitlist (pre-launch). Works while sign-in is paused:
 * captures email + care context with explicit consent. No fake counts.
 * Offer: first 100 US families, 3 months Family Pro free at launch,
 * personal setup help. Terms stated inline, honoured at launch.
 */
export function FoundingWaitlistForm({
  source = 'founding_waitlist',
  referralCode,
  compact = false,
}: {
  source?: 'founding_waitlist' | 'doctor_invite'
  referralCode?: string
  compact?: boolean
}) {
  const [email, setEmail] = React.useState('')
  const [careContext, setCareContext] = React.useState('mother')
  const [mainProblem, setMainProblem] = React.useState('missed_doses')
  const [usState, setUsState] = React.useState('')
  const [consent, setConsent] = React.useState(false)
  const [state, setState] = React.useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [error, setError] = React.useState<string | null>(null)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!consent) {
      setError('Please confirm we may email you about launch access.')
      return
    }
    setState('sending')
    setError(null)
    try {
      const params = new URLSearchParams(window.location.search)
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          source,
          careContext,
          mainProblem,
          usState: usState || undefined,
          consent,
          utmSource: params.get('utm_source') || undefined,
          utmMedium: params.get('utm_medium') || undefined,
          utmCampaign: params.get('utm_campaign') || undefined,
          referralCode,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || 'Could not join the waitlist. Please try again.')
      setState('done')
    } catch (err) {
      setState('error')
      setError(err instanceof Error ? err.message : 'Could not join the waitlist.')
    }
  }

  if (state === 'done') {
    return (
      <div role="status" className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-left dark:border-emerald-800 dark:bg-emerald-950/40">
        <CheckCircle2 className="k-check-pop mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
        <div>
          <p className="font-semibold">You&apos;re on the founding-family list.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            We&apos;ll email you when founding access opens. First 100 US families get priority
            access, 3 months of Family Pro free at launch, and personal setup help.
          </p>
        </div>
      </div>
    )
  }

  const inputClass =
    'k-input min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500'
  return (
    <form onSubmit={submit} className="w-full max-w-xl space-y-3 text-left" aria-label="Join the founding-family waitlist">
      {!compact && (
        <p className="text-sm font-medium">
          Join the founding families — first 100 US families get priority launch access,
          3 months of Family Pro free at launch, and personal setup help.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-medium sm:col-span-2">
          Email
          <input
            type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com" autoComplete="email" className={inputClass}
          />
        </label>
        <label className="space-y-1 text-xs font-medium">
          Who are you caring for?
          <select value={careContext} onChange={(e) => setCareContext(e.target.value)} className={inputClass}>
            <option value="mother">Mother</option>
            <option value="father">Father</option>
            <option value="spouse">Spouse</option>
            <option value="myself">Myself</option>
            <option value="other">Other family member</option>
          </select>
        </label>
        <label className="space-y-1 text-xs font-medium">
          Biggest problem
          <select value={mainProblem} onChange={(e) => setMainProblem(e.target.value)} className={inputClass}>
            <option value="missed_doses">Missed doses nobody notices</option>
            <option value="siblings">Siblings not in sync</option>
            <option value="too_many_medicines">Too many medicines to track</option>
            <option value="refills">Refills</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="space-y-1 text-xs font-medium sm:col-span-2">
          US state (optional)
          <input value={usState} onChange={(e) => setUsState(e.target.value)} placeholder="e.g. Ohio" maxLength={30} className={inputClass} />
        </label>
      </div>
      <label className="flex items-start gap-2 text-xs text-muted-foreground">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
        <span>Email me about Kynthai launch access. US families only, no spam, unsubscribe any time. Kynthai supports reminders and family coordination; it does not replace medical advice.</span>
      </label>
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      <Button type="submit" variant="brand" size="cta" disabled={state === 'sending'} className="k-cta w-full sm:w-auto">
        {state === 'sending' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Join the founding families
      </Button>
    </form>
  )
}

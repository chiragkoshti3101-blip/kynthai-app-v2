'use client'

import React from 'react'
import Link from 'next/link'
import { Bell, CheckCircle2, Loader2, ShieldCheck, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FoundingWaitlistForm } from '@/components/kynthai/founding-waitlist-form'

export function DoctorInviteClient({
  slug,
  doctorName,
  specialization,
  signInPaused,
}: {
  slug: string
  doctorName: string | null
  specialization: string | null
  signInPaused: boolean
}) {
  const [claimState, setClaimState] = React.useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [message, setMessage] = React.useState<string | null>(null)
  const displayName = doctorName ? `Dr. ${doctorName.replace(/^Dr\.?\s+/i, '')}` : 'Your doctor'

  async function claim() {
    setClaimState('sending')
    setMessage(null)
    try {
      const csrfRes = await fetch('/api/auth/csrf', { credentials: 'include' })
      const csrf = (await csrfRes.json().catch(() => ({}))).token || ''
      const res = await fetch(`/api/dr/${slug}/claim`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-Token': csrf } : {}) },
        body: '{}',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || 'Could not claim this invite. Sign in first, then try again.')
      setClaimState('done')
      setMessage(
        data.status === 'already_linked'
          ? 'You are already connected with this doctor on Kynthai.'
          : 'Invite claimed. Open Kynthai and accept the connection to start reminders and sharing — nothing is shared until you accept.',
      )
    } catch (err) {
      setClaimState('error')
      setMessage(err instanceof Error ? err.message : 'Could not claim this invite.')
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-4 dark:from-emerald-950/20 dark:via-background dark:to-teal-950/20">
      <div className="w-full max-w-xl rounded-3xl border bg-background p-6 shadow-xl sm:p-8">
        <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Kynthai</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Your doctor recommended Kynthai</h1>
        <p className="mt-3 text-muted-foreground">
          {displayName}{specialization ? ` (${specialization})` : ''} invited you to use Kynthai
          for medication reminders, so doses are harder to miss and your family can help.
        </p>
        <ul className="mt-5 space-y-3 text-sm">
          <li className="flex gap-2"><Bell className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Reminders for every dose, with missed-dose alerts to a family caregiver you choose.</li>
          <li className="flex gap-2"><Users className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> One shared medication plan your family can see together.</li>
          <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Your doctor can track adherence <strong>only after you accept</strong>. This link alone shares nothing — no records, no prescriptions, no tracking.</li>
        </ul>

        <div className="mt-6">
          {signInPaused ? (
            <>
              <p className="mb-3 text-sm text-muted-foreground">
                Sign-in is paused while we prepare for launch. Join the founding families and
                we&apos;ll email you when access opens — mention your doctor&apos;s invite and
                we&apos;ll connect you then, with your consent.
              </p>
              <FoundingWaitlistForm source="doctor_invite" referralCode={slug} compact />
            </>
          ) : claimState === 'done' ? (
            <div role="status" className="flex gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4 dark:border-emerald-800 dark:bg-emerald-950/40">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <p className="text-sm">{message}</p>
            </div>
          ) : (
            <>
              <Button variant="brand" size="cta" onClick={claim} disabled={claimState === 'sending'} className="w-full sm:w-auto">
                {claimState === 'sending' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Connect with {displayName}
              </Button>
              {message && <p role="alert" className="mt-3 text-sm text-rose-600">{message}</p>}
              <p className="mt-3 text-xs text-muted-foreground">
                Already have an account? Sign in first, then open this link again.
              </p>
            </>
          )}
        </div>
        <p className="mt-6 text-xs text-muted-foreground">
          Kynthai supports reminders and family coordination; it does not replace medical advice.{' '}
          <Link href="/privacy" className="underline">Privacy</Link>
        </p>
      </div>
    </main>
  )
}

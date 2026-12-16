'use client'

import * as React from 'react'
import { AlertTriangle, BellRing, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { EscalationStatus } from '@/lib/escalation-status'

/**
 * Dashboard "alerts not armed" state (audit H6). Missed-dose escalation
 * used to be default-off behind several toggles, so paying families could
 * believe they were protected while no alert would ever fire. This banner
 * states plainly whether alerts are armed, why not, and offers the single
 * explicit consent action that turns follow-ups + sharing on. It renders
 * nothing while loading or on error (never claim armed on unknown state),
 * and a compact confirmation once armed.
 */
export function AlertsNotArmedBanner() {
  const [status, setStatus] = React.useState<EscalationStatus | null>(null)
  const [arming, setArming] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    try {
      const res = await fetch('/api/user/notification-prefs', { credentials: 'include' })
      if (!res.ok) return
      const data = await res.json()
      if (data?.escalation) setStatus(data.escalation as EscalationStatus)
    } catch {
      /* unknown state: show nothing rather than implying protection */
    }
  }, [])

  React.useEffect(() => {
    void load()
  }, [load])

  if (!status) return null

  if (status.armed) {
    return (
      <Card className="border-emerald-500/30 bg-emerald-500/5">
        <CardContent className="flex items-center gap-2 p-3 text-sm text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Missed-dose alerts are armed.
        </CardContent>
      </Card>
    )
  }

  const consentBlockers = status.blockers.filter((b) => b.code !== 'plan_required')

  const arm = async () => {
    setArming(true)
    setError(null)
    try {
      const res = await fetch('/api/user/notification-prefs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          reminders: true,
          doseFollowUp: true,
          family: true,
          shareFollowUp: true,
        }),
      })
      if (!res.ok) throw new Error('Could not save alert consent. Please try again.')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save alert consent.')
    } finally {
      setArming(false)
    }
  }

  return (
    <Card className="border-amber-500/40 bg-amber-500/5" role="alert">
      <CardContent className="space-y-2 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-400">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          Missed-dose alerts are not armed
        </p>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {status.blockers.map((blocker) => (
            <li key={blocker.code}>{blocker.message}</li>
          ))}
        </ul>
        {!status.consentComplete && (
          <>
            <p className="text-xs text-muted-foreground">
              Turning this on consents to background follow-ups if a reminder is
              still pending after 15 minutes, and to sharing those follow-ups
              with your linked caregivers. No medicine details are sent. You
              can turn it off anytime in Settings.
            </p>
            <Button size="sm" onClick={arm} disabled={arming} className="min-h-11">
              <BellRing className="h-4 w-4" />
              <span className="ml-1">
                {arming ? 'Turning on…' : 'Turn on missed-dose alerts'}
              </span>
            </Button>
          </>
        )}
        {status.consentComplete && consentBlockers.length === 0 && !status.planEntitled && (
          <p className="text-xs text-muted-foreground">
            Your consent is saved — alerts will arm automatically if you upgrade
            to Family Pro.
          </p>
        )}
        {error && <p className="text-xs text-destructive">{error}</p>}
      </CardContent>
    </Card>
  )
}

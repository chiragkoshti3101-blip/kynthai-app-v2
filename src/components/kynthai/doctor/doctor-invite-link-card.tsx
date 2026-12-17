'use client'

import React from 'react'
import QRCode from 'qrcode'
import { Check, Copy, Link2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

/**
 * Shareable doctor invite link + QR for clinic posters / after-visit
 * summaries. Patients land on /dr/<slug>; nothing is shared with the
 * doctor until the patient accepts the connection in Kynthai.
 */
export function DoctorInviteLinkCard() {
  const [url, setUrl] = React.useState<string | null>(null)
  const [qr, setQr] = React.useState<string | null>(null)
  const [copied, setCopied] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let cancelled = false
    fetch('/api/doctors/invite-link', { credentials: 'include' })
      .then((r) => r.json())
      .then((data) => { if (!cancelled && data?.url) setUrl(data.url) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  React.useEffect(() => {
    if (!url) return
    QRCode.toDataURL(url, { width: 192, margin: 1 }).then(setQr).catch(() => setQr(null))
  }, [url])

  async function generate() {
    setBusy(true)
    setError(null)
    try {
      const csrfRes = await fetch('/api/auth/csrf', { credentials: 'include' })
      const csrf = (await csrfRes.json().catch(() => ({}))).token || ''
      const res = await fetch('/api/doctors/invite-link', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-Token': csrf } : {}) },
        body: '{}',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.url) throw new Error(data?.error || 'Could not create invite link.')
      setUrl(data.url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create invite link.')
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* clipboard unavailable */ }
  }

  return (
    <Card className="mb-4 border-emerald-500/30">
      <CardContent className="flex flex-wrap items-center gap-4 p-4">
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-2 font-semibold">
            <Link2 className="h-4 w-4 text-emerald-600" /> Your patient invite link
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Share it in clinic, print the QR, or add it to after-visit summaries. Patients get
            medication reminders and family alerts; you see adherence only after they accept.
          </p>
          {url ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="max-w-full truncate rounded-lg bg-muted px-2 py-1 text-xs">{url}</code>
              <Button size="sm" variant="outline" onClick={copy}>
                {copied ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy link'}
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="brand" className="mt-3" onClick={generate} disabled={busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create my invite link
            </Button>
          )}
          {error && <p role="alert" className="mt-2 text-sm text-rose-600">{error}</p>}
        </div>
        {qr && url && (
          <img src={qr} alt={`QR code for ${url}`} width={112} height={112} className="rounded-lg border bg-white p-1" />
        )}
      </CardContent>
    </Card>
  )
}

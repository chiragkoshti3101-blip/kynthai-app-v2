'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'

/** Optional, owner-initiated repair. Never infer a professional name from email. */
export function DirectoryNameForm() {
  const [busy, setBusy] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const [saved, setSaved] = React.useState(false)
  const inputId = React.useId()

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim()
    if (!name) { setFailed(true); return }
    setBusy(true)
    setFailed(false)
    try {
      const csrf = await fetch('/api/auth/csrf', { credentials: 'same-origin', cache: 'no-store' })
      if (!csrf.ok) throw new Error()
      const { token } = await csrf.json()
      if (!token) throw new Error()
      const response = await fetch('/api/user/account', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
        body: JSON.stringify({ name }),
      })
      if (!response.ok || !(await response.json()).name?.trim()) throw new Error()
      setSaved(true)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  if (saved) return <p role="status">Your profile and directory name have been saved.</p>
  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border bg-card p-4">
      <label htmlFor={inputId} className="font-semibold">Confirm your professional name</label>
      <p className="text-sm text-muted-foreground">
        Your name is unavailable. The public directory currently shows “Provider”.
        Saving replaces the name on your account and public listing.
      </p>
      <div className="flex flex-wrap gap-2">
        <input id={inputId} name="name" autoComplete="name" required maxLength={120}
          disabled={busy} className="min-h-11 min-w-0 flex-1 rounded-md border bg-background px-3" />
        <Button type="submit" disabled={busy} className="min-h-11">{busy ? 'Saving…' : 'Save name'}</Button>
      </div>
      {failed && <p role="alert" className="text-sm text-destructive">Could not confirm the update. Check the name and try again.</p>}
    </form>
  )
}

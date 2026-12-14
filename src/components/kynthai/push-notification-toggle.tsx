'use client'

import * as React from 'react'
import { Bell, BellOff, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  type PushEnableResult,
  enablePushDetailed,
  disablePush,
  currentBrowserPushStatus,
  permissionState,
  pushSupported,
  isIosStandalone,
  openBrowserNotificationSettings,
} from '@/lib/push'
import { useToast } from '@/hooks/use-toast'
import { useAppStore, selectors } from '@/lib/store'
import { rememberBrowserPushChoice } from '@/lib/browser-push-choice'
import { cn } from '@/lib/utils'
import { isNativeShell } from '@/lib/native-shell'
import { androidRegistration, isAndroidPush, nativePushPermission, registerFcmDevice, unregisterNativePushDevice } from '@/lib/fcm'

/**
 * Enable / disable browser push for the current device.
 * Shows actionable errors (iOS install, denied, missing VAPID).
 */
export function PushNotificationToggle({ className }: { className?: string }) {
  const { toast } = useToast()
  const userId = useAppStore(selectors.user)?.id
  const [enabled, setEnabled] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [hint, setHint] = React.useState<string | null>(null)

  React.useEffect(() => {
    const native = isNativeShell()
    if (native && isAndroidPush()) {
      let active = true
      setBusy(true)
      void Promise.all([nativePushPermission(), androidRegistration()]).then(([perm, registered]) => {
        if (!active) return
        setEnabled(registered === true)
        setHint(perm === 'denied'
          ? 'Notifications are blocked in Android settings.'
          : registered === null
            ? 'Registration could not be verified. Check your connection and try again.'
            : registered ? null : 'Enable notifications to register this phone.')
        setBusy(false)
      })
      return () => { active = false }
    }
    if (native) {
      void nativePushPermission().then((perm) => {
        setEnabled(perm === 'granted')
        setHint(
          perm === 'denied'
            ? 'Notifications blocked. Open phone settings for Kynthai and turn Notifications on.'
            : perm === 'unsupported'
              ? 'Native push is unavailable in this build.'
              : null,
        )
      })
      return
    }
    if (!pushSupported()) {
      setHint('Not supported in this browser')
      return
    }
    if (!isIosStandalone()) {
      setHint('iPhone: Add to Home Screen, then open the app to enable push')
      return
    }
    const perm = permissionState()
    if (perm === 'granted') {
      let active = true
      setBusy(true)
      void currentBrowserPushStatus().then((registered) => {
        if (!active) return
        setEnabled(registered === true)
        setHint(registered === null
          ? 'Could not verify registration. Check your connection and try again.'
          : registered ? null : 'Enable notifications to register this browser.')
        setBusy(false)
      })
      return () => { active = false }
    } else if (perm === 'denied') {
      setHint('Notifications blocked for this site. Open site settings, allow kynthai.app, then try again.')
    } else if (perm === 'default') {
      setHint('Tap Enable notifications so dose, doctor, and lab alerts can reach this phone.')
    }
  }, [userId])

  const onToggle = async () => {
    if (busy) return
    setBusy(true)
    try {
      if (enabled) {
        if (isNativeShell()) {
          if (!(await unregisterNativePushDevice())) {
            setHint('Could not confirm removal. Retry when connected or turn off notifications in your phone settings.')
            return
          }
        } else {
          if (!userId || !rememberBrowserPushChoice(userId, false)) {
            setHint('Could not save this preference. Turn off notifications in your browser settings.')
            return
          }
          if (!(await disablePush())) {
            setHint('Could not confirm that notifications are off. Check your connection and try again.')
            return
          }
        }
        setEnabled(false)
        setHint(null)
        toast({ title: 'Notifications off on this device' })
      } else {
        if (!isNativeShell() && permissionState() === 'denied') {
          const opened = openBrowserNotificationSettings()
          setHint(
            opened
              ? 'Allow notifications for kynthai.app in the browser settings, then return and try again.'
              : 'Use the site controls icon beside the address bar to allow notifications for kynthai.app, then try again.',
          )
          return
        }
        const result: PushEnableResult = isNativeShell()
          ? await (async (): Promise<PushEnableResult> => {
              const ok = await registerFcmDevice(true)
              return ok
                ? ({ ok: true } as const)
                : ({ ok: false, reason: 'subscribe_failed' as const, message: 'Could not register this phone for push notifications.' })
            })()
          : await enablePushDetailed()
        if (result.ok === true) {
          setEnabled(true)
          const remembered = isNativeShell() || (userId && rememberBrowserPushChoice(userId, true))
          setHint(remembered ? null : 'Registered for now. Allow browser storage to remember this choice.')
          toast({ title: 'Notifications enabled', description: 'This device is registered for alerts.' })
        } else {
          setHint(result.message)
          toast({
            title: 'Could not enable notifications',
            description: result.message,
            variant: 'destructive',
          })
        }
      }
    } finally {
      setBusy(false)
    }
  }

  if (!pushSupported() && !isNativeShell()) {
    return (
      <p className={cn('text-xs text-muted-foreground', className)}>
        Push notifications are not available in this browser.
      </p>
    )
  }

  return (
    <div className={cn('space-y-2', className)}>
      <Button
        type="button"
        variant={enabled ? 'default' : 'outline'}
        size="sm"
        className="min-h-11 w-full justify-center gap-2 sm:w-auto"
        disabled={busy}
        onClick={() => void onToggle()}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : enabled ? (
          <Bell className="h-4 w-4" />
        ) : (
          <BellOff className="h-4 w-4" />
        )}
        {enabled
          ? 'Notifications on'
          : !isNativeShell() && permissionState() === 'denied'
            ? 'Open site settings'
            : 'Enable notifications'}
      </Button>
      {hint && <p className="text-xs text-muted-foreground leading-relaxed">{hint}</p>}
    </div>
  )
}

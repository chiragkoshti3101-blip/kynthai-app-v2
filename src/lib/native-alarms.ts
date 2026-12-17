/**
 * Native OS alarms + on-device notification history (H12: one mechanism
 * per platform, never both for the same dose).
 * Android APK: DoseAlarm plugin ONLY (exact AlarmManager + full-screen
 *   intent). LocalNotifications is a fallback solely when the plugin call
 *   itself fails, so a dose cannot ring twice.
 * iOS: LocalNotifications ONLY, time-sensitive interruption level (requires
 *   the com.apple.developer.usernotifications.time-sensitive entitlement in
 *   ios/App/App/App.entitlements + the capability on the App ID). Apple does
 *   not allow full-screen takeover.
 * Web: no-op for OS alarms; Web Push + in-app overlay.
 */

'use client'

export type NativeAlarmInput = {
  id: number
  title: string
  body: string
  at: Date
  medName?: string
  extra?: Record<string, string>
}

export type StoredNotification = {
  id: string
  title: string
  body: string
  createdAt: string
  read: boolean
  type: string
}

function isNative(): boolean {
  try {
    const w = window as any
    return !!(w.Capacitor?.isNativePlatform?.() || w.Capacitor?.isNative === true)
  } catch {
    return false
  }
}

function getPlatform(): string {
  try {
    return (window as any).Capacitor?.getPlatform?.() || 'web'
  } catch {
    return 'web'
  }
}

export async function ensureNativeNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined') return false
  if (!isNative()) {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      const p = await Notification.requestPermission()
      return p === 'granted'
    }
    return typeof Notification !== 'undefined' && Notification.permission === 'granted'
  }
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const cur = await LocalNotifications.checkPermissions()
    if (cur.display === 'granted') return true
    const req = await LocalNotifications.requestPermissions()
    return req.display === 'granted'
  } catch {
    return false
  }
}

/**
 * Schedule a dose alarm at absolute time.
 * Android native: exact AlarmManager + full-screen intent (covers whole phone).
 * iOS native: high-priority local notification (Apple blocks full-screen over other apps).
 */
export async function scheduleNativeAlarm(input: NativeAlarmInput): Promise<void> {
  await ensureNativeNotificationPermission()
  await appendStoredNotification({
    id: `sched-${input.id}`,
    title: input.title,
    body: input.body,
    createdAt: new Date().toISOString(),
    read: false,
    type: 'reminder',
  })

  if (!isNative()) return

  const platform = getPlatform()

  // Android: custom exact AlarmManager plugin (must registerPlugin — Capacitor 8
  // does not expose custom plugins on Capacitor.Plugins by default).
  // H12: on success this is the ONLY mechanism for the dose — return before
  // the LocalNotifications path below can schedule a duplicate.
  if (platform === 'android') {
    try {
      const { registerPlugin } = await import('@capacitor/core')
      const DoseAlarm = registerPlugin<{
        schedule: (opts: { id: number; title: string; body: string; atMs: number }) => Promise<unknown>
      }>('DoseAlarm')
      await DoseAlarm.schedule({
        id: input.id,
        title: input.title,
        body: input.body,
        atMs: input.at.getTime(),
      })
      return
    } catch (e) {
      console.warn('[native-alarms] DoseAlarm plugin failed, falling back', e)
    }
  }

  // iOS (and Android plugin-failure fallback): Capacitor local notifications
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    try {
      await LocalNotifications.createChannel({
        id: 'kynthai_dose_alarm',
        name: 'Medication reminders',
        description: 'Dose and emergency alarms with sound',
        importance: 5,
        visibility: 1,
        sound: 'med_chime',
        vibration: true,
      } as any)
    } catch {
      /* exists */
    }
    await LocalNotifications.schedule({
      notifications: [
        {
          id: input.id,
          title: input.title,
          body: input.body,
          schedule: { at: input.at, allowWhileIdle: true },
          channelId: 'kynthai_dose_alarm',
          // iOS: break through Focus/summary when the time-sensitive
          // entitlement is provisioned; harmless where it is not.
          interruptionLevel: 'timeSensitive',
          extra: {
            medName: input.medName || '',
            alarm: '1',
            ...input.extra,
          },
          // iOS: omit custom name so system default alert plays (invalid file = silent)
          // Android: beep.wav in res/raw
          
        },
      ],
    })
  } catch (e) {
    console.warn('[native-alarms] schedule failed', e)
  }
}

export async function cancelNativeAlarm(id: number): Promise<void> {
  if (!isNative()) return
  try {
    // H12: Capacitor 8 does not expose custom plugins on Capacitor.Plugins;
    // the previous lookup silently never cancelled the Android alarm.
    const { registerPlugin } = await import('@capacitor/core')
    const DoseAlarm = registerPlugin<{
      cancel: (opts: { id: number }) => Promise<unknown>
    }>('DoseAlarm')
    await DoseAlarm.cancel({ id })
  } catch {
    /* ignore */
  }
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    await LocalNotifications.cancel({ notifications: [{ id }] })
  } catch {
    /* ignore */
  }
}

export async function cancelAllNativeAlarms(ids: number[] = []): Promise<void> {
  if (!isNative()) return
  // Android DoseAlarm has no list API; cancel the ids the caller scheduled.
  for (const id of ids) void cancelNativeAlarm(id)
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const pending = await LocalNotifications.getPending()
    if (pending.notifications.length) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      })
    }
  } catch {
    /* ignore */
  }
}

const HISTORY_KEY = 'kynthai.device.notification.history'

export async function appendStoredNotification(n: StoredNotification): Promise<void> {
  try {
    const list = await getStoredNotifications()
    const next = [n, ...list.filter((x) => x.id !== n.id)].slice(0, 100)
    if (isNative()) {
      const { Preferences } = await import('@capacitor/preferences')
      await Preferences.set({ key: HISTORY_KEY, value: JSON.stringify(next) })
    } else {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next))
    }
  } catch {
    /* ignore */
  }
}

export async function getStoredNotifications(): Promise<StoredNotification[]> {
  try {
    if (isNative()) {
      const { Preferences } = await import('@capacitor/preferences')
      const { value } = await Preferences.get({ key: HISTORY_KEY })
      return value ? (JSON.parse(value) as StoredNotification[]) : []
    }
    const raw = localStorage.getItem(HISTORY_KEY)
    return raw ? (JSON.parse(raw) as StoredNotification[]) : []
  } catch {
    return []
  }
}

export async function markStoredRead(id?: string): Promise<void> {
  const list = await getStoredNotifications()
  const next = list.map((n) => (id ? (n.id === id ? { ...n, read: true } : n) : { ...n, read: true }))
  try {
    if (isNative()) {
      const { Preferences } = await import('@capacitor/preferences')
      await Preferences.set({ key: HISTORY_KEY, value: JSON.stringify(next) })
    } else {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next))
    }
  } catch {
    /* ignore */
  }
}

export async function bindNativeNotificationOpen(
  onAlarm: (payload: { title?: string; body?: string; medName?: string }) => void,
): Promise<() => void> {
  if (!isNative()) return () => {}
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const sub = await LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
      const n = e.notification as {
        id?: number
        title?: string
        body?: string
        extra?: Record<string, unknown>
      }
      if (!n) return
      const extra = (n.extra || {}) as Record<string, string>
      onAlarm({
        title: n.title,
        body: n.body,
        medName: extra.medName || n.title,
      })
      void appendStoredNotification({
        id: `tap-${n.id}-${Date.now()}`,
        title: n.title || 'Kynthai',
        body: n.body || '',
        createdAt: new Date().toISOString(),
        read: false,
        type: 'reminder',
      })
    })
    return () => {
      void sub.remove()
    }
  } catch {
    return () => {}
  }
}

export function isNativeShell(): boolean {
  if (typeof window === 'undefined') return false
  return isNative()
}

/** True only on Android native APK — OS may show full-screen over other apps. */
export function supportsOsFullScreenAlarm(): boolean {
  return isNative() && getPlatform() === 'android'
}


/** Android APK: check native POST_NOTIFICATIONS (MainActivity also prompts on launch). */
export async function requestNativeNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !isNative()) return false
  try {
    const { registerPlugin } = await import('@capacitor/core')
    const DoseAlarm = registerPlugin<{ requestPermissions: () => Promise<{ granted?: boolean }> }>('DoseAlarm')
    const res = await DoseAlarm.requestPermissions()
    return !!res?.granted
  } catch {
    /* ignore */
  }
  return false
}


/** Open Android/iOS system notification settings when allowNoti was denied. */
export async function openNativeNotificationSettings(): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    const { Capacitor, registerPlugin } = await import('@capacitor/core')
    if (!Capacitor.isNativePlatform()) return false
    const DoseAlarm = registerPlugin<{ openNotificationSettings: () => Promise<void> }>('DoseAlarm')
    await DoseAlarm.openNotificationSettings()
    return true
  } catch {
    return false
  }
}

/**
 * Android 12/12L: exact alarms need SCHEDULE_EXACT_ALARM, a special access the
 * user grants in system settings. Without it doses degrade to inexact alarms
 * that Doze can delay. Android 13+ grants it at install for reminder apps.
 * Returns true on non-Android platforms so callers can ignore it there.
 */
export async function canScheduleExactAlarms(): Promise<boolean> {
  if (typeof window === 'undefined') return true
  try {
    const { Capacitor, registerPlugin } = await import('@capacitor/core')
    if (Capacitor.getPlatform() !== 'android') return true
    const DoseAlarm = registerPlugin<{ canScheduleExactAlarms: () => Promise<{ granted?: boolean }> }>(
      'DoseAlarm',
    )
    const res = await DoseAlarm.canScheduleExactAlarms()
    return res?.granted !== false
  } catch {
    return true
  }
}

/** Open the system screen where exact-alarm access can be allowed. */
export async function openExactAlarmSettings(): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    const { Capacitor, registerPlugin } = await import('@capacitor/core')
    if (Capacitor.getPlatform() !== 'android') return false
    const DoseAlarm = registerPlugin<{ openExactAlarmSettings: () => Promise<unknown> }>('DoseAlarm')
    await DoseAlarm.openExactAlarmSettings()
    return true
  } catch {
    return false
  }
}

/**
 * Android 14+: full-screen intents can be denied, which downgrades the
 * whole-phone alarm takeover to an ordinary notification. Returns true on
 * platforms/builds where the capability is always available.
 */
export async function canUseFullScreenIntent(): Promise<boolean> {
  if (typeof window === 'undefined') return true
  try {
    const { Capacitor, registerPlugin } = await import('@capacitor/core')
    if (Capacitor.getPlatform() !== 'android') return true
    const DoseAlarm = registerPlugin<{ canUseFullScreenIntent: () => Promise<{ granted?: boolean }> }>(
      'DoseAlarm',
    )
    const res = await DoseAlarm.canUseFullScreenIntent()
    return res?.granted !== false
  } catch {
    return true
  }
}

/** Open the system screen where full-screen notifications can be allowed. */
export async function openFullScreenIntentSettings(): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    const { Capacitor, registerPlugin } = await import('@capacitor/core')
    if (Capacitor.getPlatform() !== 'android') return false
    const DoseAlarm = registerPlugin<{ openFullScreenIntentSettings: () => Promise<unknown> }>(
      'DoseAlarm',
    )
    await DoseAlarm.openFullScreenIntentSettings()
    return true
  } catch {
    return false
  }
}

/**
 * Re-arm persisted dose alarms after the app was force-swiped from recents.
 * Android cancels AlarmManager alarms on force-stop; this re-schedules them
 * from the SharedPreferences-backed alarm list that survives the kill.
 */
export async function restoreNativeAlarms(): Promise<void> {
  if (!isNative()) return
  try {
    const { registerPlugin } = await import('@capacitor/core')
    const DoseAlarm = registerPlugin<{ restore: () => Promise<void> }>('DoseAlarm')
    await DoseAlarm.restore()
  } catch { /* plugin missing or not Android */ }
}

/** Rolling native-alarm horizon: schedule this many days ahead (H12). */
export const NATIVE_ALARM_HORIZON_DAYS = 7

/** Deterministic 31-bit notification id for a reminder row id. */
export function nativeAlarmId(reminderId: string): number {
  let h = 0
  for (let i = 0; i < reminderId.length; i++) {
    h = (Math.imul(31, h) + reminderId.charCodeAt(i)) | 0
  }
  return Math.abs(h) % 2000000000
}

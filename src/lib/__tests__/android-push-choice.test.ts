import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  token: 'synthetic-fcm-registration',
  fetch: vi.fn(),
  register: vi.fn(),
  listener: vi.fn(),
  read: vi.fn(),
}))
vi.mock('@/lib/native-shell', () => ({ isNativeShell: () => true }))
vi.mock('@capacitor/core', () => ({ registerPlugin: () => ({ getFcmToken: m.read }) }))
vi.mock('@capacitor/push-notifications', () => ({ PushNotifications: {
  checkPermissions: async () => ({ receive: 'granted' }), register: m.register, addListener: m.listener,
} }))

let choice: string | null
beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  choice = null
  vi.stubGlobal('window', {
    Capacitor: { getPlatform: () => 'android' },
    localStorage: { getItem: () => choice, setItem: (_: string, v: string) => { choice = v } },
    setTimeout,
  })
  vi.stubGlobal('fetch', m.fetch)
  m.read.mockResolvedValue({ found: true, token: m.token })
  m.fetch.mockImplementation(async (url: string) => Response.json(
    url.endsWith('/csrf') ? { token: 'proof' } : url.endsWith('/status') ? { registered: false } : { success: true, removed: 1 }))
})
afterEach(() => { vi.unstubAllGlobals() })

it('requires actual registration rather than a granted Android permission', async () => {
  const { androidRegistration } = await import('../fcm')
  expect(await androidRegistration()).toBe(false)
  const [path, request] = m.fetch.mock.calls[1]
  expect(path).toBe('/api/notifications/fcm-register/status')
  expect(request.headers['X-CSRF-Token']).toBe('proof')
  expect(JSON.parse(request.body)).toEqual({ type: 'fcm', token: m.token })
})
it('remembers disabling across a restart and rejects a late registration callback', async () => {
  const api = await import('../fcm')
  expect(await api.registerFcmDevice()).toBe(true)
  const onToken = m.listener.mock.calls.find(([event]) => event === 'registration')![1]
  expect(await api.unregisterNativePushDevice()).toBe(true)
  const removal = m.fetch.mock.calls.find(([, req]) => req.method === 'DELETE')
  expect(removal?.[1].headers['X-CSRF-Token']).toBe('proof')
  expect(choice).toBe('off')
  m.fetch.mockClear()
  onToken({ value: m.token })
  vi.resetModules()
  const restarted = await import('../fcm')
  expect(await restarted.registerFcmDevice()).toBe(false)
  expect(await restarted.androidRegistration()).toBe(false)
  expect(m.fetch).not.toHaveBeenCalled()
  expect(await restarted.registerFcmDevice(true)).toBe(true)
  expect(choice).toBe('on')
})
it('blocks automatic retries while removal is unconfirmed and permits an explicit retry', async () => {
  const api = await import('../fcm')
  m.fetch.mockResolvedValueOnce(Response.json({ token: 'proof' })).mockResolvedValueOnce(new Response('', { status: 503 }))
  expect(await api.unregisterNativePushDevice()).toBe(false)
  expect(choice).toBe('pending')
  expect(await api.registerFcmDevice()).toBe(false)
  expect(m.register).not.toHaveBeenCalled()
  expect(await api.unregisterNativePushDevice()).toBe(true)
  expect(choice).toBe('off')
})
it('never reports removal when it cannot identify the device', async () => {
  const api = await import('../fcm')
  m.read.mockResolvedValue({ found: false, token: null })
  expect(await api.unregisterNativePushDevice()).toBe(false)
  expect(m.fetch).not.toHaveBeenCalled()
})

import { createECDH, randomBytes } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterEach, expect, it, vi } from 'vitest'
import webpush from 'web-push'

const m = vi.hoisted(() => ({ find: vi.fn(), remove: vi.fn(), fcm: vi.fn() }))
vi.mock('@/lib/db', () => ({ db: { pushSubscription: { findMany: m.find, delete: m.remove } } }))
vi.mock('@/lib/fcm-http-v1', () => ({ sendFcmMessage: m.fcm }))
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), phiSafeError: vi.fn() } }))
import { sendPushToUser } from '@/lib/push-server'

const { decrypt } = createRequire(import.meta.url)('http_ece')
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.resetAllMocks() })

it('signs and encrypts a browser notification and routes a native copy without network access', async () => {
  const vapid = webpush.generateVAPIDKeys()
  vi.stubEnv('NEXT_PUBLIC_VAPID_PUBLIC_KEY', vapid.publicKey)
  vi.stubEnv('VAPID_PRIVATE_KEY', vapid.privateKey)
  const device = createECDH('prime256v1')
  const p256dh = device.generateKeys().toString('base64url')
  const authSecret = randomBytes(16)
  const endpoint = 'https://push.example.invalid/fixture'
  m.find.mockResolvedValue([
    { id: 'web', type: 'webpush', endpoint, p256dh, auth: authSecret.toString('base64url') },
    { id: 'native', type: 'fcm', token: 'fixture-token' },
  ])
  m.fcm.mockResolvedValue('fixture-acceptance')
  // Intercept transport before the network. Generate the actual encrypted
  // request with the library and decrypt it using the synthetic device key.
  let signed = false
  let received: unknown
  const web = vi.spyOn(webpush, 'sendNotification').mockImplementation(async (subscription, message, options) => {
    const request = webpush.generateRequestDetails(subscription, message, options)
    signed = Boolean(request.headers.Authorization)
    received = JSON.parse(decrypt(request.body, { authSecret, privateKey: device, version: 'aes128gcm' }).toString('utf8'))
    return { statusCode: 201, body: '', headers: {} }
  })
  const notice = { title: 'Synthetic test', body: 'Fixture', url: '/settings', tag: 'test' }
  const result = await sendPushToUser('fixture', notice)
  expect(m.find.mock.calls[0][0].where).toEqual({ userId: 'fixture' })
  expect(web).toHaveBeenCalledTimes(1)
  expect(signed).toBe(true)
  expect(received).toMatchObject(notice)
  expect(m.fcm).toHaveBeenCalledTimes(1)
  expect(m.fcm.mock.calls[0][0]).toMatchObject({ token: 'fixture-token', data: { url: '/settings' } })
  expect(result).toEqual({ sent: 2, failed: 0 })
  // An expired web endpoint must not remove a working native registration.
  m.remove.mockResolvedValue({})
  web.mockRejectedValueOnce({ statusCode: 410 })
  expect(await sendPushToUser('fixture', notice)).toEqual({ sent: 1, failed: 1 })
  expect(m.remove).toHaveBeenCalledExactlyOnceWith({ where: { id: 'web' } })
})

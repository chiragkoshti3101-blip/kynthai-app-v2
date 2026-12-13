import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { sendFcmMessage } from '../fcm-http-v1'

const mocks = vi.hoisted(() => ({ authorize: vi.fn(), request: vi.fn() }))
vi.mock('google-auth-library', () => ({
  JWT: class { getAccessToken = mocks.authorize },
}))

const message = { token: 'fixture', notification: { title: 'Fixture', body: 'Test' } }

beforeEach(() => {
  vi.stubEnv('FIREBASE_PROJECT_ID', 'fixture-project')
  vi.stubEnv('FIREBASE_CLIENT_EMAIL', 'fixture@example.invalid')
  vi.stubEnv('FIREBASE_PRIVATE_KEY', 'fixture')
  vi.stubGlobal('fetch', mocks.request)
  mocks.authorize.mockResolvedValue({ token: 'fixture-auth' })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('submits one authenticated HTTP v1 message and requires a provider receipt', async () => {
  mocks.request.mockResolvedValue(Response.json({ name: 'projects/fixture-project/messages/123' }))
  expect(await sendFcmMessage(message)).toBe('projects/fixture-project/messages/123')
  expect(mocks.request).toHaveBeenCalledTimes(1)
  expect(mocks.request).toHaveBeenCalledWith(
    'https://fcm.googleapis.com/v1/projects/fixture-project/messages:send',
    expect.objectContaining({
      method: 'POST',
      headers: { Authorization: 'Bearer fixture-auth', 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
      redirect: 'error',
    }),
  )
})

it('identifies unregistered devices without deleting tokens on unrelated errors', async () => {
  const details = [{ '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError', errorCode: 'UNREGISTERED' }]
  mocks.request.mockResolvedValueOnce(Response.json({ error: { details } }, { status: 404 }))
  await expect(sendFcmMessage(message)).rejects.toMatchObject({ code: 'messaging/registration-token-not-registered' })
  for (const status of [200, 401, 404, 503]) {
    mocks.request.mockResolvedValueOnce(Response.json({}, { status }))
    await expect(sendFcmMessage(message)).rejects.toThrow('FCM request failed')
  }
})

it('fails before sending when authentication is unavailable', async () => {
  mocks.authorize.mockRejectedValueOnce(new Error('opaque failure'))
  await expect(sendFcmMessage(message)).rejects.toThrow('FCM authorization failed')
  vi.stubEnv('FIREBASE_PRIVATE_KEY', '')
  await expect(sendFcmMessage(message)).rejects.toThrow('FCM is not configured')
  expect(mocks.request).not.toHaveBeenCalled()
})

import type { JWT } from 'google-auth-library'

type FcmMessage = {
  token: string
  notification: { title: string; body: string }
  data?: Record<string, string>
  android?: {
    priority: 'HIGH' | 'NORMAL'
    notification: {
      channel_id: string
      sound: string
      notification_priority: 'PRIORITY_HIGH' | 'PRIORITY_DEFAULT'
    }
  }
  apns?: {
    headers: Record<string, string>
    payload: { aps: { sound: string; 'content-available': number } }
  }
}

let client: JWT | undefined

export function hasFcmCredentials(): boolean {
  return Boolean(process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY)
}

async function authorize(): Promise<string> {
  if (!client) {
    const { JWT } = await import('google-auth-library')
    client = new JWT({
      email: process.env.FIREBASE_CLIENT_EMAIL,
      key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
    })
  }
  const { token } = await client.getAccessToken()
  if (!token) throw new Error('Missing FCM authorization')
  return token
}

// Only cloud messaging is used. The issuer, scope and destination are fixed.
export async function sendFcmMessage(message: FcmMessage): Promise<string> {
  const project = process.env.FIREBASE_PROJECT_ID
  if (!project || !hasFcmCredentials()) throw new Error('FCM is not configured')
  const endpoint = 'https://fcm.googleapis.com/v1/projects/' + encodeURIComponent(project) + '/messages:send'
  const token = await authorize().catch(() => {
    throw new Error('FCM authorization failed')
  })
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  })
  const result = await response.json().catch(() => null)
  if (response.ok && typeof result?.name === 'string' && result.name) return result.name

  // Do not remove subscriptions on project, authentication or payload errors.
  const details = result?.error?.details
  if (response.status === 404 && Array.isArray(details) && details.some(detail =>
    detail?.['@type'] === 'type.googleapis.com/google.firebase.fcm.v1.FcmError' &&
    detail.errorCode === 'UNREGISTERED')) {
    throw Object.assign(new Error('FCM registration expired'), {
      code: 'messaging/registration-token-not-registered',
    })
  }
  throw new Error('FCM request failed (' + response.status + ')')
}

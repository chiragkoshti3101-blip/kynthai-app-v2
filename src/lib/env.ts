/**
 * Startup environment variable validation.
 *
 * Call validateEnv() at app startup (e.g., in next.config.ts or a startup script)
 * to ensure all required variables are set before the server begins accepting requests.
 *
 * In production, missing required vars will throw and prevent the app from starting.
 * In development, only critical vars are checked.
 */

const REQUIRED_IN_PROD = [
  'DATABASE_URL',
  'SESSION_SECRET',
  'ENCRYPTION_KEY',
  'ADMIN_EMAILS',
  'CRON_SECRET',
  'CORS_ORIGIN',
  'UPSTASH_REDIS_REST_URL',
  'UPSTASH_REDIS_REST_TOKEN',
] as const

const REQUIRED_IN_ALL = [
  'NODE_ENV',
] as const

const OPTIONAL_WITH_DEFAULTS: Record<string, string> = {
  NVIDIA_MODEL: 'meta/llama-3.2-11b-vision-instruct',
  NVIDIA_BASE_URL: 'https://integrate.api.nvidia.com/v1',
  VIDEO_TOKEN_SECRET: '',
  SENTRY_DSN: '',
  SENTRY_ORG: '',
  SENTRY_PROJECT: '',
  NEXT_PUBLIC_API_URL: 'https://kynthai.app',
}

export function env(key: string, fallback?: string): string | undefined {
  const value = process.env[key]?.trim()
  if (value) return value
  return fallback
}

export function validateEnv(): void {
  const isProd = process.env.NODE_ENV === 'production'
  const toCheck = isProd ? [...REQUIRED_IN_ALL, ...REQUIRED_IN_PROD] : REQUIRED_IN_ALL

  const missing: string[] = []
  for (const key of toCheck) {
    const value = process.env[key]?.trim()
    if (!value) {
      missing.push(key)
    }
  }

  if (missing.length > 0) {
    const env = isProd ? 'production' : 'development'
    throw new Error(
      `[Kynthai] Missing required environment variables for ${env}:\n` +
      `  ${missing.map(m => `${m}=<missing>`).join('\n  ')}\n` +
      `See .env.example for documentation.`
    )
  }

  // Health Data Protection: Validate DATABASE_URL has encrypted connection in production
  if (isProd) {
    if (!process.env.SESSION_SIGNING_SECRET?.trim() && !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
      throw new Error(
        '[Kynthai] Production requires SESSION_SIGNING_SECRET or SUPABASE_SERVICE_ROLE_KEY to sign session cookies.'
      )
    }
    const dbUrl = process.env.DATABASE_URL || ''
    if (!dbUrl.includes('sslmode=')) {
      throw new Error(
        '[Kynthai][Health Data Protection] DATABASE_URL must include sslmode=require (or sslmode=verify-ca / sslmode=verify-full). ' +
        'Database connections must be encrypted in transit.'
      )
    }
    // Health Data Protection: Validate ENCRYPTION_KEY format (64 hex chars = 32 bytes)
    const encKey = process.env.ENCRYPTION_KEY || ''
    if (encKey && !/^[a-fA-F0-9]{64}$/.test(encKey)) {
      throw new Error(
        '[Kynthai][Health Data Protection] ENCRYPTION_KEY must be exactly 64 hexadecimal characters (256 bits). ' +
        'Generate with: openssl rand -hex 32'
      )
    }
  }

  // Log optional vars that are set (for debugging)
  for (const [key, defaultValue] of Object.entries(OPTIONAL_WITH_DEFAULTS)) {
    if (process.env[key] === undefined) {
      if (defaultValue) {
        process.env[key] = defaultValue
      }
    }
  }
}

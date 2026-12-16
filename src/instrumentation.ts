import type { Instrumentation } from 'next'
import { captureRequestError } from '@sentry/nextjs'

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  // Keep an operational signal even when an external reporter is unavailable.
  // Use the route template only. Raw URLs, error messages and headers may contain medical data.
  console.error(JSON.stringify({
    event: 'request_failure',
    route: context.routePath,
    handler: context.routeType,
    method: request.method,
    runtime: process.env.NEXT_RUNTIME,
  }))
  if (process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN) {
    await captureRequestError(error, request, context)
  }
}

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    // Fail before serving requests when production secrets or health-data
    // transport/encryption settings are missing or malformed.
    const { validateEnv } = await import('./lib/env')
    validateEnv()
    await import('../sentry.server.config')
  }

  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('../sentry.edge.config')
  }
}

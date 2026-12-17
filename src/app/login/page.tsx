import type { Metadata } from 'next'
import { LoginPage } from '@/components/kynthai/login-page'
import { ErrorBoundary } from '@/components/kynthai/error-boundary'
import { SignInPausedNotice } from '@/components/kynthai/signin-paused-notice'
import { isSignInDisabled } from '@/lib/signin-pause'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to Kynthai — family health, patient, doctor, or lab portal.',
  alternates: { canonical: 'https://kynthai.app/login' },
}

export default async function LoginRoute({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const params = await searchParams
  if (isSignInDisabled()) {
    return <SignInPausedNotice />
  }
  return (
    <ErrorBoundary>
      <LoginPage initialDemo={params?.demo === '1'} />
    </ErrorBoundary>
  )
}

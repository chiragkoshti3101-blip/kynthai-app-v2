import type { Metadata } from 'next'
import { LoginPage } from '@/components/kynthai/login-page'
import { ErrorBoundary } from '@/components/kynthai/error-boundary'
import { SignInPausedNotice } from '@/components/kynthai/signin-paused-notice'
import { isSignInDisabled } from '@/lib/signin-pause'

export const metadata: Metadata = {
  title: 'Create Account',
  description: 'Create a Kynthai account — family, patient, doctor, or lab portal.',
  alternates: { canonical: 'https://kynthai.app/register' },
}

export default function RegisterRoute() {
  if (isSignInDisabled()) {
    return <SignInPausedNotice />
  }
  return (
    <ErrorBoundary>
      <LoginPage initialMode="register" />
    </ErrorBoundary>
  )
}

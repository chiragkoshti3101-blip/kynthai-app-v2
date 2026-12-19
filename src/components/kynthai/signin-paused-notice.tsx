import Link from 'next/link'
import { KynthaiBrand } from './logo'
import { SIGNIN_PAUSED_MESSAGE } from '@/lib/signin-pause'

/**
 * Shown instead of the sign-in / registration form while sign-in is paused
 * (see src/lib/signin-pause.ts). Rendered by the /login and /register
 * server routes when isSignInDisabled() is true.
 */
export function SignInPausedNotice() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-md text-center">
        <Link href="/" aria-label="Kynthai home" className="inline-flex min-h-11 items-center">
          <KynthaiBrand />
        </Link>
        <h1 className="mt-8 text-3xl font-bold tracking-tight">Coming soon</h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          {SIGNIN_PAUSED_MESSAGE}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/#founding-waitlist"
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-emerald-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            Join the founding waitlist
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-emerald-500/40 px-5 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/10 dark:text-emerald-300"
          >
            Back to home
          </Link>
        </div>
      </div>
    </main>
  )
}

/**
 * Server-only response helper for the sign-in pause (see signin-pause.ts).
 * Kept separate from the core flag so client components can import
 * isSignInDisabled without pulling in `next/server`.
 *
 * Body shape matches jsonError() in api-helpers ({ error, code }) without
 * importing it — api-helpers drags in the DB/auth stack, which these routes
 * should not need just to refuse a request while paused.
 */
import { NextResponse } from 'next/server';
import { SIGNIN_PAUSED_CODE, SIGNIN_PAUSED_MESSAGE } from './signin-pause';

export function signInPausedResponse(): NextResponse {
  return NextResponse.json(
    { error: SIGNIN_PAUSED_MESSAGE, code: SIGNIN_PAUSED_CODE },
    {
      status: 503,
      headers: { 'X-Content-Type-Options': 'nosniff' },
    },
  );
}

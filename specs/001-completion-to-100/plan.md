# Plan: Kynthai completion to 100/100

**Feature:** 001-completion-to-100 · **Spec:** ./spec.md

## Technical decisions

| Requirement | Decision | Rationale |
|---|---|---|
| Perf budget enforcement | Measure with curl (HTML size, chunk sizes, brotli, cache headers, TTFB per route) then fix top offenders | No Lighthouse in env; curl gives the same hard numbers |
| JS weight | Move client-only islands to server components where the interactivity allows; keep portal shells client | Biggest LMS/INP lever is initial JS |
| Image delivery | Confirm next/image + AVIF/WebP + deviceSizes | Config already present; verify no raw `<img>` in app routes |
| Brotli | Vercel provides it automatically when the framework is detected | Verify response, not config |
| Cache headers | `/_next/static` immutable by default in Next 16 | Verify with curl, no code change expected |
| SEO per-page | Add/extend `generateMetadata` in route files lacking it; ensure absolute canonical via metadataBase | Next App Router pattern already used |
| MFA step-up | Add `aal`-style guard: `mfa/disable` + `mfa/enroll` require a fresh TOTP factor or current password | Closes H3 |
| CSP nonce | Per-request nonce in middleware for inline bootstrap scripts; `strict-dynamic` retained | Closes M8; requires the inline scripts to carry the nonce |
| Reset token | Require the emailed single-use token on `/api/auth/reset-password` instead of trusting any recovery session | Closes M10 |
| Provider verification | Verify the existing document-upload path satisfies DOCUMENTS_REQUIRED, then confirm admin approval endpoint | Already implemented; needs exercising |
| Prescription PDF | Verify existing generator produces a valid PDF with no PHI leak | Already implemented; needs exercising |
| Data export | Verify existing export produces a downloadable file | Already implemented; needs exercising |
| SOS contacts | Exercise contact add → SOS fires → contact notified | Already implemented; needs exercising |

## Order of work

1. Perf + SEO audit → fixes → re-measure.
2. Security: MFA step-up → CSP nonce → reset token.
3. Functional: provider verification → prescription PDF → data export → SOS contacts.
4. Converge: all gates, deploy, live verification per acceptance scenario.

## Risks

- CSP nonce change can break hydration if an inline script is missed → verify every page renders after the change (probe + curl of key routes).
- MFA step-up can lock out a demo user → keep CI bypass and test with a real enrolled user.
- Perf fixes must not regress the 452-test suite.
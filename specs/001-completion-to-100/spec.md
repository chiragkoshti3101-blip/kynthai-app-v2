# Spec: Kynthai completion to 100/100

**Feature:** 001-completion-to-100
**Date:** 2026-12-11
**Status:** in progress

## Problem

Kynthai is deployed on the new Vercel account (kynthai.app live) and the core
flows are verified working, but the app is not yet complete end to end:
performance/SEO are unmeasured, three security findings remain open by design
decision (MFA enforcement, CSP nonce, reset-token), and several flows have
never been exercised (provider verification, prescription PDF, data export,
SOS contacts, video consults). The owner's standard is: zero errors, complete
from security to bugs, every layer from design to execution.

## Goals

1. Every page and route performs acceptably on mobile and desktop.
2. SEO surface complete and correct (titles, canonicals, sitemap, structured data).
3. No HIGH security findings open.
4. Every non-provider-blocked flow exercised end to end as its real role.
5. All gates green: typecheck, lint, 452+ tests, production build.

## Acceptance scenarios

### Performance
- **Given** a cold load of `/` on a mobile viewport, **When** measured, **Then**
  the HTML is under 150 KB, initial JS under 400 KB, and TTFB under 1.0 s.
- **Given** any key route (`/`, `/login`, `/pricing`, `/features`), **When**
  requested with brotli, **Then** the response is brotli-compressed.
- **Given** `/_next/static/*` assets, **When** requested, **Then** they carry
  long-lived immutable cache headers.

### SEO
- **Given** any indexed page, **When** fetched, **Then** it has a unique title
  (30-60 chars), a meta description (50-160 chars), and an absolute canonical.
- **Given** `/sitemap.xml`, **When** fetched, **Then** every URL is absolute and
  returns 200.
- **Given** `/`, **When** fetched, **Then** valid JSON-LD is present (Organization,
  SoftwareApplication, HowTo).

### Security
- **Given** `mfa/disable` called with only a session cookie, **When** the request
  lacks a step-up factor, **Then** it is rejected (403) and the MFA stays enabled.
- **Given** a CSP response, **When** inspected, **Then** `script-src` uses a
  per-request nonce instead of `'unsafe-inline'`.
- **Given** a password-reset request, **When** the recovery session is older
  than 15 minutes or reused, **Then** it is rejected.

### Functional completeness
- **Given** a doctor uploading verification documents, **When** submitted, **Then**
  verificationStatus advances and an admin can approve.
- **Given** a doctor generating a prescription PDF, **When** requested, **Then** a
  valid PDF downloads containing the prescription data and no PHI leak.
- **Given** a user requesting data export, **When** completed, **Then** a real
  file downloads containing their records.
- **Given** a caretaker with SOS contacts configured, **When** SOS fires, **Then**
  the configured contacts are notified.

## Out of scope

- Stripe payment processing (owner directive: intentionally unconfigured).
- AI features dependent on NVIDIA inference access / OpenAI credits (provider-blocked).
- iOS APNs push (needs an Apple Developer key only the owner can create).
- Android native push end-to-end proof (needs a physical device).

## Non-functional requirements

- Security: no HIGH findings open; every gate stays green after each change.
- Performance: budget above; no regression on existing routes.
- Accessibility: maintain the current 126/126 cross-device probe pass rate.
</content>
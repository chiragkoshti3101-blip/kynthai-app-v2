# Tasks: Kynthai completion to 100/100

Derived from plan.md + spec.md acceptance scenarios.

## Performance + SEO
- [ ] P1 Audit live perf (HTML size, chunk sizes, brotli, cache headers, TTFB per route)
- [ ] P2 Audit live SEO (titles/descriptions/canonicals/sitemap/structured data)
- [ ] P3 Fix perf findings (top offenders first)
- [ ] P4 Fix SEO findings (metadata per route)
- [ ] P5 Re-measure and confirm budgets met

## Security
- [ ] S1 MFA step-up on mfa/disable and mfa/enroll
- [ ] S2 CSP per-request nonce replacing 'unsafe-inline'
- [ ] S3 Single-use emailed token required on reset-password
- [ ] S4 Re-run security battery (auth, IDOR, CSRF, headers, secrets)

## Functional completeness
- [ ] F1 Provider verification: document upload → status advance → admin approval
- [ ] F2 Prescription PDF generates a valid file, no PHI leak
- [ ] F3 Data export downloads a real file
- [ ] F4 SOS contacts configured → notified on SOS
- [ ] F5 Re-verify all 5 portals end to end after changes

## Converge
- [ ] C1 typecheck clean
- [ ] C2 eslint clean
- [ ] C3 vitest all pass
- [ ] C4 production build green
- [ ] C5 cross-device probe 126/126 maintained
- [ ] C6 deploy + verify live per acceptance scenario
- [ ] C7 commit + PR, update spec status
</content>
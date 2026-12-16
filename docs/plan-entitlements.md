# Plan entitlements — single source and gating decisions

Source of truth in code: `src/lib/entitlements.ts`. It mirrors the published
pricing page (`src/components/kynthai/pricing-page.tsx`). Prices are defined
in `src/lib/currency.ts` and were not changed by Batch B.

| Capability | Free | Plus | Family Pro |
| --- | --- | --- | --- |
| Member profiles (incl. owner) | 1 | 1 | 4 |
| Active medications | 10 total | Unlimited | Unlimited |
| AI chats | 3 per local day | Unlimited | Unlimited |
| Smart reminders + snooze | Yes | Yes | Yes |
| Interaction screening | Yes | Yes | Yes |
| Prescription scanning | No | Yes | Yes |
| Pill identifier (packaging-text, unverified) | No | Yes | Yes |
| Weekly adherence summary | No | Yes | Yes |
| Caregiver dashboard / family reports | No | No | Yes |
| Missed-dose escalation alerts | No | No | Yes |
| SOS emergency alerts | Yes* | Yes* | Yes |

\* Explicit safety decision: SOS is listed under Family Pro on the pricing
page but is **not paywalled** in code. An emergency alert must never be
blocked by billing state. Pricing copy should be aligned to this decision
(or the decision revisited explicitly) — flagged for Raj.

Other explicit decisions:

- Escalation consent may be captured on any plan (onboarding, invite
  acceptance, dashboard banner, settings) so upgrading arms alerts
  immediately, but alerts are only sent while the family owner's plan
  includes missed-dose alerts. The dashboard shows an "alerts not armed"
  state with the exact blockers.
- The former free 1-prescription-scan/week allowance was not part of the
  published free tier and was removed; scanning is Plus and above.
- Medication cap is active medications for the account (Free: 10 total),
  not adds per day and not 3 per family member. The old 3-per-member cap
  that blocked paying Family Pro families is gone.
- Profile cap counts the owner's own profile: Free/Plus have 1 profile
  total, Family Pro 4 total. Existing over-cap families keep read access;
  only adding another profile is blocked.
- Legacy tier value `pro` counts as Plus. Unknown tier values fail closed
  to Free.
- AI quota resets at the user's local midnight (stored IANA timezone,
  fallback America/New_York), not UTC midnight.
- Basic family/member/medication management endpoints are not gated beyond
  the profile and medication caps, so a downgraded family can still view
  and manage its existing data and use SOS.

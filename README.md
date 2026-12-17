# KynthAI

Your family’s health, connected.

Kynthai brings medication reminders, family care coordination, doctor consultations, lab bookings, and privacy-first health tools into one connected experience. **Kynthai is US-only**: it is built for adult children in the United States managing medications for an aging parent, pricing is in USD, and emergency guidance uses US numbers (911, and 988 for mental-health crises). Kynthai is not a HIPAA-covered entity or business associate and does not claim HIPAA compliance (see `HIPAA-COMPLIANCE.md`).

## Development

```bash
npm ci
cp .env.example .env.local   # fill in values; never commit .env.local
npm run dev
npm run typecheck && npm run lint && npm run test:ci
```

Canonical consumer pricing lives in `src/lib/currency.ts`; after a price change run `node scripts/generate-pricing-assets.mjs` to regenerate `public/llms*.txt`.

## Source of truth

The production application is deployed from the main branch of this repository.

# Batch D workflow patches — Raj to apply

The Muse GitHub App has no `workflows` permission, so these could not be
pushed. **Base:** the local `batches/d` workflow copies, which already
contain the unmerged E2E changes (local-build e2e-smoke, prod-canary
split). Easiest path: copy `workflows/*.yml` over `.github/workflows/`
wholesale (they include both the E2E changes and Batch D), review the
diff, commit. Or apply the `.patch` files with `git apply` after the
E2E patch.

| File | Change |
|---|---|
| `ci.yml` | H15: pnpm → npm everywhere (supabase-integration, audit). H16: capacity-probe + exposure-guard removed from PR CI (they hit production). |
| `prod-canary.yml` | H16: capacity-probe + exposure-guard added here (scheduled/manual, non-blocking). |
| `deploy.yml` | H15: pnpm → npm everywhere. NOTE: Vercel still deploys independently of this workflow — enable required status checks / deployment checks in GitHub+Vercel settings so production waits for CI (H16, settings-only, cannot be patched). |
| `db-schema-sync.yml` | H17: push-to-main trigger removed; `workflow_dispatch` only, `dry_run` defaults true, job behind `production-schema` Environment (create it with required reviewers), Node 22, `npm ci`. |
| `reminder-push-cron.yml` | H11: anchor cron 4-hourly → hourly; `alert-on-failure` job opens/updates one tracking issue on worker failure (chain-death alerting). Managed cron/queue with SLA remains the long-term fix. |

## Sequencing with the Batch D PR

The PR deletes `pnpm-lock.yaml` + `pnpm-workspace.yaml`. Until these
workflow files land, the `supabase-integration` (ci.yml) and pnpm jobs
in deploy.yml will fail on the PR branch. Apply these workflow changes
to the PR branch (or main first), then re-run CI.

## Root probe deletions (Low)

`root-probe-deletions.txt` lists 50 orphan root `*.mjs` probe scripts
(42 reference production). Snapshot push cannot delete, and the
per-file `delete_file` API would mean 50 commits/approvals, so they are
listed for one local commit:

```bash
xargs -a root-probe-deletions.txt git rm --
git rm -r .claude-flow .ruflo .ruvector   # committed agent artefacts
```

Kept: `viewport-probe.mjs`, `security-probe.mjs`,
`cookie-banner-test.mjs`, `newsletter-test.mjs` (referenced by
`package.json` probe scripts). `src/lib/session-refresh.ts` (dead code,
no importers) is deleted in the PR via `delete_file` if that succeeds;
otherwise add it to the `git rm` list.

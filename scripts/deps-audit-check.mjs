#!/usr/bin/env node
/**
 * CI dependency audit gate runner.
 *
 * Runs `npm audit --json` and fails the build on every HIGH or CRITICAL
 * advisory, except for an explicit, reviewed allowlist entry in
 * check-deps.mjs. No advisory exceptions are currently required; the
 * package-level fallback remains empty.
 *
 * Exit 0 = clean or only explicitly allowlisted advisories.
 * Exit 1 = an un-allowlisted high/critical advisory (blocks release).
 */
import { execFileSync } from 'node:child_process';
import { isAllowlistedAdvisory, isAllowlistedPackage } from './check-deps.mjs';

let raw;
try {
  // H15: npm is the single package manager; audit the npm lockfile tree
  // that Vercel actually installs (previously pnpm audit on a diverged lock).
  raw = execFileSync('npm', ['audit', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
} catch (e) {
  // npm audit exits non-zero when findings exist; stdout still has the JSON.
  raw = `${e.stdout || ''}`;
}

let audit;
try {
  audit = JSON.parse(raw);
} catch {
  console.error('[deps] could not parse npm audit output');
  process.exit(2);
}

if (!audit?.vulnerabilities || typeof audit.vulnerabilities !== 'object' ||
    Array.isArray(audit.vulnerabilities) || !audit.metadata?.vulnerabilities) {
  console.error('[deps] incomplete npm audit response');
  process.exit(2);
}
const summary = audit.metadata.vulnerabilities;
const vulnerabilities = audit.vulnerabilities;
const advisories = Object.values(vulnerabilities);
if (advisories.some(a => typeof a?.severity !== 'string' || !a.name) ||
    ['critical', 'high'].some(level => Number(summary?.[level]) > 0 &&
      !advisories.some(a => a.severity.toLowerCase() === level))) {
  console.error('[deps] inconsistent npm audit results');
  process.exit(2);
}
for (const advisory of advisories) {
  if (['low', 'moderate'].includes(advisory.severity)) {
    console.log(`[deps] ${advisory.severity}: ${advisory.name}`);
  }
}
const blockers = [];
const allowlisted = [];

for (const [name, info] of Object.entries(vulnerabilities)) {
  const sev = (info?.severity || '').toLowerCase();
  if (sev !== 'high' && sev !== 'critical') continue;
  const via = info?.via || [];
  // Collect GHSA ids: `via` items are either advisory objects (with .url) or
  // plain dependency-name strings that reference sibling vulnerability
  // entries. Handle both.
  const ghsas = new Set();
  for (const v of via) {
    if (typeof v === 'object' && v && v.url) {
      const g = ((v.url) || '').split('/').pop();
      if (g) ghsas.add(g);
    } else if (typeof v === 'string') {
      const sibling = vulnerabilities[v];
      const svia = sibling?.via || [];
      for (const s of svia) {
        if (s && s.url) {
          const g = s.url.split('/').pop();
          if (g) ghsas.add(g);
        }
      }
    }
  }
  const ghsaList = Array.from(ghsas);
  // Allow when every GHSA is known-allowlisted, OR when the advisory surfaces
  // without any GHSA id against a package-level allowlist entry (e.g. `prisma`
  // reporting GHSA-ggr8-5vv4-36mx with an empty via id — see check-deps.mjs).
  const allowed =
    (ghsaList.length > 0 && ghsaList.every((g) => isAllowlistedAdvisory(g))) ||
    (ghsaList.length === 0 && isAllowlistedPackage(name));
  (allowed ? allowlisted : blockers).push({
    name,
    severity: sev,
    ghsas: ghsaList,
    isDirect: info?.isDirect ?? false,
    range: info?.range || '',
  });
}

if (allowlisted.length) {
  console.log(
    '[deps] explicitly allowlisted advisories:\n' +
      allowlisted
        .map((a) => `  - ${a.name} (${a.severity}) ${a.range} via ${a.ghsas.join(', ')}`)
        .join('\n')
  );
}

if (blockers.length) {
  console.error('[deps] BLOCKING high/critical advisories (fix before release):\n' +
    blockers.map((a) => `  - ${a.name} (${a.severity}) ${a.range} via ${a.ghsas.join(', ')}`).join('\n'));
  process.exit(1);
}

console.log(`[deps] OK — no un-allowlisted high/critical advisories (reviewed ${advisories.length} advisory records)`);

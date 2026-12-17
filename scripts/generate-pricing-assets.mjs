#!/usr/bin/env node
/**
 * Regenerate pricing copy in public/llms.txt + public/llms-full.txt
 * from the canonical prices in src/lib/currency.ts (M14).
 *
 * Run after any price change:  node scripts/generate-pricing-assets.mjs
 * The pricing-literals test fails CI if these files drift from
 * currency.ts, which is the reminder to run this.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const currencySrc = fs.readFileSync(path.join(root, 'src/lib/currency.ts'), 'utf8')

function usdBlock(name) {
  const start = currencySrc.indexOf(`export const ${name}`)
  if (start < 0) throw new Error(`${name} not found in currency.ts`)
  const block = currencySrc.slice(start, start + 1200)
  const usd = block.match(/USD:\s*\{([\s\S]*?)\n  \}/)
  if (!usd) throw new Error(`USD block not found in ${name}`)
  const grab = tier => {
    const m = usd[1].match(
      new RegExp(`${tier}:\\s*\\{\\s*monthly:\\s*([0-9.]+),\\s*yearly:\\s*([0-9.]+)`),
    )
    if (!m) throw new Error(`${name}.USD.${tier} not found`)
    return { monthly: Number(m[1]), yearly: Number(m[2]) }
  }
  return { plus: grab('plus'), family_pro: grab('family_pro') }
}

const pricing = usdBlock('PRICING')
const legacy = usdBlock('LEGACY_PRICING')
const label = n => `$$${n}` // $$ escapes to a literal $ in replace()

const replacements = [
  // llms.txt plan lines
  [/^(- Plus:.*— )\$[0-9.]+\/month or \$[0-9.]+\/year$/m,
    `$1${label(pricing.plus.monthly)}/month or ${label(pricing.plus.yearly)}/year`],
  [/^(- Family Pro:.*— )\$[0-9.]+\/month or \$[0-9.]+\/year$/m,
    `$1${label(pricing.family_pro.monthly)}/month or ${label(pricing.family_pro.yearly)}/year`],
  [/^(- Launch offer \(new customers\): )\$[0-9.]+\/month Plus and \$[0-9.]+\/month Family Pro/m,
    `$1${label(legacy.plus.monthly)}/month Plus and ${label(legacy.family_pro.monthly)}/month Family Pro`],
  [/^(- Existing Founding Members: keep the )\$[0-9.]+\/mo Individual and \$[0-9.]+\/mo Family/m,
    `$1${label(legacy.plus.monthly)}/mo Individual and ${label(legacy.family_pro.monthly)}/mo Family`],
  // llms-full.txt table + prose
  [/^(\| Plus \| )\$[0-9.]+( \| )\$[0-9.]+( \|)/m,
    `$1${label(pricing.plus.monthly)}$2${label(pricing.plus.yearly)}$3`],
  [/^(\| Family Pro \| )\$[0-9.]+( \| )\$[0-9.]+( \|)/m,
    `$1${label(pricing.family_pro.monthly)}$2${label(pricing.family_pro.yearly)}$3`],
  [/^(Launch offer: first 3 months at )\$[0-9.]+( \(Plus\) or )\$[0-9.]+( \(Family Pro\))/m,
    `$1${label(legacy.plus.monthly)}$2${label(legacy.family_pro.monthly)}$3`],
  [/(\*\*How much does Kynthai cost\?\*\* Free tier; Plus at )\$[0-9.]+\/month or \$[0-9.]+\/year; Family Pro at \$[0-9.]+\/month or \$[0-9.]+\/year\. A three-month launch price of \$[0-9.]+ \/ \$[0-9.]+/,
    `$1${label(pricing.plus.monthly)}/month or ${label(pricing.plus.yearly)}/year; Family Pro at ${label(pricing.family_pro.monthly)}/month or ${label(pricing.family_pro.yearly)}/year. A three-month launch price of ${label(legacy.plus.monthly)} / ${label(legacy.family_pro.monthly)}`],
]

for (const rel of ['public/llms.txt', 'public/llms-full.txt']) {
  const file = path.join(root, rel)
  let text = fs.readFileSync(file, 'utf8')
  for (const [pattern, replacement] of replacements) {
    text = text.replace(pattern, replacement)
  }
  fs.writeFileSync(file, text)
  console.log(`pricing regenerated: ${rel}`)
}

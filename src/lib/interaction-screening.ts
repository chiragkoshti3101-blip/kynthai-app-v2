/**
 * Deterministic drug-interaction screening (H8).
 *
 * The curated interaction map (src/lib/medicine-db-cache.ts) is the
 * primary — and only authoritative — source of findings. An LLM may
 * explain these findings in plain language, but it can never add,
 * remove, or downgrade one, and its failure never changes the result.
 *
 * Fail-closed contract: anything we could not check is reported as
 * "couldn't check" / incomplete with riskLevel "unknown" — never as an
 * empty interaction list with riskLevel "none"/score 0, which reads as
 * false reassurance. Unrecognized medication names make the screen
 * incomplete for the same reason: absence from our map is not evidence
 * of safety.
 *
 * Optional external enrichment: openFDA drug labels are keyless, so
 * `lookupOpenFdaLabelWarnings` can fetch label interaction text when
 * INTERACTION_EXTERNAL_LOOKUP=1. It only ever ADDS warnings; a lookup
 * failure marks the screen incomplete rather than clearing anything.
 * (RxNorm's interaction API was discontinued by NLM in Jan 2024, so it
 * is not used.)
 */
import { DRUG_INTERACTIONS } from './medicine-db-cache'
import { AI_DISCLAIMER } from './ai-safety'

/** Brand / synonym → generic key used in the curated map. */
export const DRUG_SYNONYMS: Record<string, string> = {
  coumadin: 'warfarin',
  jantoven: 'warfarin',
  eliquis: 'apixaban',
  xarelto: 'rivaroxaban',
  pradaxa: 'dabigatran',
  plavix: 'clopidogrel',
  advil: 'ibuprofen',
  motrin: 'ibuprofen',
  aleve: 'naproxen',
  naprosyn: 'naproxen',
  celebrex: 'celecoxib',
  tylenol: 'acetaminophen',
  paracetamol: 'acetaminophen',
  lipitor: 'atorvastatin',
  crestor: 'rosuvastatin',
  zocor: 'simvastatin',
  pravachol: 'pravastatin',
  zoloft: 'sertraline',
  prozac: 'fluoxetine',
  paxil: 'paroxetine',
  lexapro: 'escitalopram',
  celexa: 'citalopram',
  effexor: 'venlafaxine',
  cymbalta: 'duloxetine',
  ultram: 'tramadol',
  viagra: 'sildenafil',
  cialis: 'tadalafil',
  nexium: 'esomeprazole',
  prilosec: 'omeprazole',
  protonix: 'pantoprazole',
  prevacid: 'lansoprazole',
  zestril: 'lisinopril',
  prinivil: 'lisinopril',
  vasotec: 'enalapril',
  altace: 'ramipril',
  cozaar: 'losartan',
  diovan: 'valsartan',
  aldactone: 'spironolactone',
  lasix: 'furosemide',
  lopressor: 'metoprolol',
  toprol: 'metoprolol',
  inderal: 'propranolol',
  tenormin: 'atenolol',
  coreg: 'carvedilol',
  norvasc: 'amlodipine',
  cardizem: 'diltiazem',
  calan: 'verapamil',
  cordarone: 'amiodarone',
  lanoxin: 'digoxin',
  glucophage: 'metformin',
  glucotrol: 'glipizide',
  diabeta: 'glyburide',
  synthroid: 'levothyroxine',
  levoxyl: 'levothyroxine',
  dilantin: 'phenytoin',
  tegretol: 'carbamazepine',
  lamictal: 'lamotrigine',
  depakote: 'valproate',
  valproic: 'valproate',
  lithium_carbonate: 'lithium',
  cipro: 'ciprofloxacin',
  levaquin: 'levofloxacin',
  flagyl: 'metronidazole',
  biaxin: 'clarithromycin',
  diflucan: 'fluconazole',
  sporanox: 'itraconazole',
  nizoral: 'ketoconazole',
  rifadin: 'rifampin',
  bactrim: 'trimethoprim',
  septra: 'trimethoprim',
  sulfamethoxazole: 'trimethoprim',
  zyloprim: 'allopurinol',
  colcrys: 'colchicine',
  fosamax: 'alendronate',
  singulair: 'montelukast',
  ventolin: 'albuterol',
  proair: 'albuterol',
  ambien: 'zolpidem',
  xanax: 'alprazolam',
  ativan: 'lorazepam',
  klonopin: 'clonazepam',
  valium: 'diazepam',
  benadryl: 'diphenhydramine',
  vistaril: 'hydroxyzine',
  seroquel: 'quetiapine',
  risperdal: 'risperidone',
  zyprexa: 'olanzapine',
  abilify: 'aripiprazole',
  haldol: 'haloperidol',
  remeron: 'mirtazapine',
  desyrel: 'trazodone',
  elavil: 'amitriptyline',
  pamelor: 'nortriptyline',
  buspar: 'buspirone',
  imitrex: 'sumatriptan',
  sumatriptan: 'triptans',
  rizatriptan: 'triptans',
  zolmitriptan: 'triptans',
  nitroglycerin: 'nitroglycerin',
  nitrostat: 'nitroglycerin',
  isordil: 'isosorbide',
  imdur: 'isosorbide',
  cardura: 'doxazosin',
  flomax: 'tamsulosin',
  potassium_chloride: 'potassium_supplements',
  klor_con: 'potassium_supplements',
  hydrochlorothiazide: 'hydrochlorothiazide',
  hctz: 'hydrochlorothiazide',
  entresto: 'sacubitril',
  lopid: 'gemfibrozil',
  tricor: 'fenofibrate',
  zetia: 'ezetimibe',
  januvia: 'sitagliptin',
  jardiance: 'empagliflozin',
  farxiga: 'dapagliflozin',
  actos: 'pioglitazone',
  amaryl: 'glimepiride',
  pepcid: 'famotidine',
  tagamet: 'cimetidine',
  zantac: 'ranitidine',
  lopressor_xl: 'metoprolol',
}

const KNOWN_KEYS: Set<string> = (() => {
  const keys = new Set<string>()
  for (const [drug, interacts] of Object.entries(DRUG_INTERACTIONS)) {
    keys.add(drug)
    for (const other of interacts) keys.add(other)
  }
  for (const target of Object.values(DRUG_SYNONYMS)) keys.add(target)
  // Common generics with no curated pair still count as "recognized" so a
  // routine list isn't forever "incomplete" — but only well-known ones.
  for (const extra of [
    'acetaminophen', 'cetirizine', 'loratadine', 'fexofenadine', 'gabapentin',
    'pregabalin', 'hydrochlorothiazide', 'amlodipine', 'atenolol', 'carvedilol',
    'furosemide', 'insulin', 'aspirin', 'amoxicillin', 'azithromycin',
    'doxycycline', 'cephalexin', 'prednisone', 'methylprednisolone',
    'dexamethasone', 'fluticasone', 'budesonide', 'albuterol', 'tamsulosin',
    'finasteride', 'oxybutynin', 'donepezil', 'memantine', 'levodopa',
    'carbidopa', 'ropinirole', 'pramipexole', 'melatonin', 'vitamin_d',
    'cholecalciferol', 'cyanocobalamin', 'folic_acid', 'ferrous_sulfate',
    'calcium_carbonate', 'magnesium_oxide', 'omeprazole', 'esomeprazole',
    'pantoprazole', 'famotidine', 'sucralfate', 'docusate', 'senna',
    'polyethylene_glycol', 'loperamide', 'ondansetron', 'meclizine',
    'cyclobenzaprine', 'methocarbamol', 'baclofen', 'tizanidine',
    'hydrocodone', 'oxycodone', 'morphine', 'codeine', 'fentanyl',
    'buprenorphine', 'naloxone', 'gabapentin', 'topiramate', 'levetiracetam',
    'zonisamide', 'lacosamide', 'primidone', 'phenobarbital', 'clobazam',
    'eszopiclone', 'suvorexant', 'ramelteon', 'trazodone', 'mirtazapine',
    'bupropion', 'vortioxetine', 'vilazodone', 'aripiprazole', 'lurasidone',
    'ziprasidone', 'paliperidone', 'clozapine', 'chlorpromazine',
    'benztropine', 'trihexyphenidyl', 'amantadine', 'selegiline',
    'rasagiline', 'entacapone', 'apomorphine', 'safinamide',
  ]) keys.add(extra)
  return keys
})()

/**
 * Normalize a free-text medication entry ("Warfarin 5mg (5 mg)", "Eliquis
 * 5 mg tablet") to a curated-map key, or null when unrecognized.
 * Multi-ingredient entries resolve to the first recognized ingredient;
 * callers surface the original name in output.
 */
export function normalizeMedicationName(raw: string): string | null {
  if (!raw) return null
  const cleaned = raw
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  if (!cleaned) return null
  const candidates = [cleaned, ...cleaned.split('_')]
  // Try longest joins first so "potassium_chloride" beats "potassium".
  const parts = cleaned.split('_').filter(Boolean)
  for (let len = Math.min(parts.length, 3); len >= 1; len--) {
    for (let i = 0; i + len <= parts.length; i++) {
      const join = parts.slice(i, i + len).join('_')
      if (DRUG_SYNONYMS[join]) return DRUG_SYNONYMS[join]
      if (KNOWN_KEYS.has(join)) return join
    }
  }
  for (const c of candidates) {
    if (DRUG_SYNONYMS[c]) return DRUG_SYNONYMS[c]
    if (KNOWN_KEYS.has(c)) return c
  }
  return null
}

export type InteractionSeverity = 'mild' | 'moderate' | 'severe' | 'critical'

export interface ScreenedInteraction {
  medications: [string, string]
  /** Normalized keys the finding is based on. */
  keys: [string, string]
  severity: InteractionSeverity
  severityScore: number
  type: 'drug-drug'
  clinicalSignificance: 'high' | 'moderate' | 'low'
  description: string
  recommendation: string
  alternativeSuggestion: string
  source: 'curated'
}

export interface ScreeningResult {
  interactions: ScreenedInteraction[]
  summary: string
  riskLevel: 'low' | 'moderate' | 'high' | 'critical' | 'unknown'
  riskScore: number | null
  foodInteractions: Array<{ medication: string; food: string; description: string; recommendation: string }>
  timingAdvice: string[]
  allergyAlerts: string[]
  generalNote: string
  screening: {
    status: 'complete' | 'incomplete' | 'could_not_check'
    source: 'curated'
    checkedMedications: string[]
    unrecognizedMedications: string[]
    /** True when an external lookup was attempted and failed. */
    externalLookupFailed?: boolean
    message: string
  }
}

const ANTICOAGULANTS = new Set(['warfarin', 'apixaban', 'rivaroxaban', 'dabigatran', 'edoxaban', 'heparin', 'enoxaparin'])
const ANTIPLATELETS = new Set(['aspirin', 'clopidogrel', 'prasugrel', 'ticagrelor'])
const NSAIDS = new Set(['ibuprofen', 'naproxen', 'celecoxib', 'diclofenac', 'meloxicam', 'ketorolac', 'indomethacin'])
const SEROTONERGIC = new Set([
  'sertraline', 'fluoxetine', 'paroxetine', 'citalopram', 'escitalopram',
  'venlafaxine', 'duloxetine', 'tramadol', 'triptans', 'linezolid',
  'methylene_blue', 'mao_inhibitors', 'maois', 'mirtazapine', 'trazodone',
  'amitriptyline', 'nortriptyline', 'methadone', 'dextromethorphan', 'lithium',
])
const NITRATES = new Set(['nitrates', 'nitroglycerin', 'isosorbide'])
const PDE5 = new Set(['sildenafil', 'tadalafil', 'vardenafil', 'avanafil'])

function severityFor(a: string, b: string): { severity: InteractionSeverity; score: number } {
  const pair = new Set([a, b])
  const has = (s: Set<string>) => [...pair].some(x => s.has(x))
  const both = (s: Set<string>, t: Set<string>) =>
    ([...pair].some(x => s.has(x)) && [...pair].some(x => t.has(x)))
  // Contraindicated / potentially fatal combinations.
  if (both(PDE5, NITRATES)) return { severity: 'critical', score: 10 }
  if (pair.has('methotrexate') && pair.has('trimethoprim')) return { severity: 'critical', score: 9 }
  if (has(SEROTONERGIC) && (pair.has('mao_inhibitors') || pair.has('maois') || pair.has('linezolid'))) {
    return { severity: 'critical', score: 9 }
  }
  if (pair.has('sacubitril') && ['lisinopril', 'enalapril', 'ramipril'].some(x => pair.has(x))) {
    return { severity: 'critical', score: 9 }
  }
  // Bleeding-risk stacks.
  if (both(ANTICOAGULANTS, NSAIDS) || both(ANTICOAGULANTS, ANTIPLATELETS) || both(ANTIPLATELETS, NSAIDS)) {
    return { severity: 'severe', score: 8 }
  }
  if (has(ANTICOAGULANTS)) return { severity: 'severe', score: 7 }
  if (both(SEROTONERGIC, SEROTONERGIC) && a !== b) return { severity: 'severe', score: 7 }
  if (pair.has('lithium') || pair.has('digoxin') || pair.has('methotrexate') || pair.has('phenytoin')) {
    return { severity: 'severe', score: 7 }
  }
  if (pair.has('potassium_supplements') || pair.has('spironolactone')) {
    return { severity: 'moderate', score: 5 }
  }
  return { severity: 'moderate', score: 5 }
}

function describe(a: string, b: string, severity: InteractionSeverity): string {
  const pretty = (k: string) => k.replace(/_/g, ' ')
  if (PDE5.has(a) || PDE5.has(b)) {
    if (NITRATES.has(a) || NITRATES.has(b)) {
      return `Combining ${pretty(a)} with ${pretty(b)} can cause a dangerous drop in blood pressure. This combination is contraindicated.`
    }
  }
  const bleeding =
    (ANTICOAGULANTS.has(a) || ANTICOAGULANTS.has(b) || ANTIPLATELETS.has(a) || ANTIPLATELETS.has(b)) &&
    (NSAIDS.has(a) || NSAIDS.has(b) || ANTICOAGULANTS.has(a) || ANTICOAGULANTS.has(b) || ANTIPLATELETS.has(a) || ANTIPLATELETS.has(b))
  if (bleeding && a !== b) {
    return `${pretty(a)} together with ${pretty(b)} increases bleeding risk. Watch for unusual bruising, blood in urine or stool, black stools, or bleeding that won't stop.`
  }
  if (SEROTONERGIC.has(a) && SEROTONERGIC.has(b)) {
    return `${pretty(a)} together with ${pretty(b)} can raise serotonin levels too much (serotonin syndrome): agitation, confusion, fever, sweating, tremor or muscle stiffness need urgent care.`
  }
  return `A clinically significant interaction between ${pretty(a)} and ${pretty(b)} is documented in Kynthai's curated interaction map (${severity}). One drug can change how the other works or raise the risk of side effects.`
}

const ALLERGY_CLASSES: Record<string, string[]> = {
  penicillin: ['amoxicillin', 'ampicillin', 'penicillins', 'dicloxacillin', 'piperacillin'],
  sulfa: ['trimethoprim', 'sulfamethoxazole', 'sulfonamides', 'celecoxib'],
  sulfonamide: ['trimethoprim', 'sulfamethoxazole', 'sulfonamides'],
  nsaid: ['ibuprofen', 'naproxen', 'celecoxib', 'diclofenac', 'meloxicam', 'aspirin', 'ketorolac'],
  aspirin: ['aspirin', 'ibuprofen', 'naproxen', 'celecoxib', 'diclofenac', 'meloxicam'],
  statin: ['atorvastatin', 'rosuvastatin', 'simvastatin', 'pravastatin', 'lovastatin', 'fluvastatin', 'pitavastatin'],
  ace_inhibitor: ['lisinopril', 'enalapril', 'ramipril', 'benazepril'],
  codeine: ['codeine', 'morphine', 'oxycodone', 'hydrocodone', 'tramadol'],
  opioid: ['codeine', 'morphine', 'oxycodone', 'hydrocodone', 'tramadol', 'fentanyl'],
}

export function parseAllergies(allergies?: string | string[] | null): string[] {
  if (!allergies) return []
  if (Array.isArray(allergies)) return allergies.map(String).filter(Boolean)
  try {
    const parsed = JSON.parse(allergies)
    if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean)
  } catch { /* plain text below */ }
  return allergies.split(/[,;]/).map(s => s.trim()).filter(Boolean)
}

function allergyAlertsFor(
  meds: Array<{ display: string; key: string | null }>,
  allergies: string[],
): string[] {
  const alerts: string[] = []
  for (const allergy of allergies) {
    const aKey = normalizeMedicationName(allergy) ??
      allergy.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
    const classMembers = ALLERGY_CLASSES[aKey] ?? []
    for (const med of meds) {
      if (!med.key) continue
      if (med.key === aKey || classMembers.includes(med.key)) {
        alerts.push(
          `${med.display} may conflict with the recorded allergy "${allergy}". Do not take it until a prescriber or pharmacist confirms it is safe.`,
        )
      }
    }
  }
  return [...new Set(alerts)]
}

/**
 * Screen a medication list deterministically. Pure and synchronous —
 * no network, no LLM, no quota.
 */
export function screenInteractions(
  medications: string[],
  allergies?: string | string[] | null,
): ScreeningResult {
  const entries = medications
    .map(m => String(m ?? '').trim())
    .filter(Boolean)
    .map(display => ({ display, key: normalizeMedicationName(display) }))

  const unrecognized = entries.filter(e => !e.key).map(e => e.display)
  const recognized = entries.filter((e): e is { display: string; key: string } => !!e.key)
  const allergyAlerts = allergyAlertsFor(entries, parseAllergies(allergies))

  if (entries.length === 0) {
    return {
      interactions: [],
      summary:
        "We couldn't check interactions because no medications were provided. Add the medication list and check again — an empty list does not mean there are no interactions.",
      riskLevel: 'unknown',
      riskScore: null,
      foodInteractions: [],
      timingAdvice: [],
      allergyAlerts,
      generalNote: AI_DISCLAIMER,
      screening: {
        status: 'could_not_check',
        source: 'curated',
        checkedMedications: [],
        unrecognizedMedications: [],
        message: "Couldn't check: no medications were provided.",
      },
    }
  }

  const interactions: ScreenedInteraction[] = []
  const seenPairs = new Set<string>()
  for (let i = 0; i < recognized.length; i++) {
    for (let j = i + 1; j < recognized.length; j++) {
      const a = recognized[i]!
      const b = recognized[j]!
      if (a.key === b.key) continue
      const pairId = [a.key, b.key].sort().join('|')
      if (seenPairs.has(pairId)) continue
      const listed =
        (DRUG_INTERACTIONS[a.key] ?? []).includes(b.key) ||
        (DRUG_INTERACTIONS[b.key] ?? []).includes(a.key)
      if (!listed) continue
      seenPairs.add(pairId)
      const { severity, score } = severityFor(a.key, b.key)
      interactions.push({
        medications: [a.display, b.display],
        keys: [a.key, b.key],
        severity,
        severityScore: score,
        type: 'drug-drug',
        clinicalSignificance: score >= 7 ? 'high' : score >= 4 ? 'moderate' : 'low',
        description: describe(a.key, b.key, severity),
        recommendation:
          severity === 'critical' || severity === 'severe'
            ? 'Contact the prescriber or pharmacist promptly before taking these together. Do not stop a prescribed medicine on your own unless a clinician tells you to — seek urgent care for severe symptoms.'
            : 'Mention this combination to the prescriber or pharmacist at the next visit or refill, and watch for new side effects.',
        alternativeSuggestion: 'Discuss any medication changes with your prescriber or pharmacist.',
        source: 'curated',
      })
    }
  }
  interactions.sort((x, y) => y.severityScore - x.severityScore)

  const incomplete = unrecognized.length > 0
  const maxScore = interactions.length ? Math.max(...interactions.map(x => x.severityScore)) : 0
  const riskScore = interactions.length
    ? Math.min(100, maxScore * 10 + (interactions.length - 1) * 5)
    : incomplete
      ? null
      : 10
  const riskLevel: ScreeningResult['riskLevel'] = interactions.length
    ? maxScore >= 9
      ? 'critical'
      : maxScore >= 7
        ? 'high'
        : 'moderate'
    : incomplete
      ? 'unknown'
      : 'low'

  const summary = interactions.length
    ? `Found ${interactions.length} known interaction${interactions.length === 1 ? '' : 's'} in the curated map${incomplete ? `, but ${unrecognized.length} medication(s) couldn't be recognized, so this check is incomplete` : ''}. Review the findings below with a prescriber or pharmacist.`
    : incomplete
      ? `No known interactions were found among the recognized medications, but we couldn't check ${unrecognized.join(', ')} — those names weren't recognized, so this is not a clean result. Ask a pharmacist to check the full list.`
      : 'No known interactions were found in the curated map for this list. That does not rule out interactions — the map is not exhaustive, and dose, timing, supplements, and conditions matter. A pharmacist can confirm.'

  return {
    interactions,
    summary,
    riskLevel,
    riskScore,
    foodInteractions: [],
    timingAdvice: [],
    allergyAlerts,
    generalNote: AI_DISCLAIMER,
    screening: {
      status: incomplete ? 'incomplete' : 'complete',
      source: 'curated',
      checkedMedications: recognized.map(e => e.display),
      unrecognizedMedications: unrecognized,
      message: incomplete
        ? `Couldn't fully check: ${unrecognized.join(', ')} not recognized.`
        : 'Checked against the curated interaction map.',
    },
  }
}

/**
 * Optional openFDA label enrichment (keyless). Returns label interaction
 * snippets for recognized drugs; throws on network/HTTP failure so the
 * caller can mark the screen incomplete instead of silently clearing it.
 * Never used to remove or downgrade a curated finding.
 */
export async function lookupOpenFdaLabelWarnings(
  medications: string[],
  fetchFn: typeof fetch = fetch,
  timeoutMs = 4000,
): Promise<Array<{ medication: string; warning: string }>> {
  const warnings: Array<{ medication: string; warning: string }> = []
  const keys = [...new Set(medications.map(m => normalizeMedicationName(m)).filter(Boolean))] as string[]
  for (const key of keys.slice(0, 10)) {
    const query = encodeURIComponent(`openfda.generic_name:"${key.replace(/_/g, ' ')}"`)
    const res = await fetchFn(
      `https://api.fda.gov/drug/label.json?search=${query}&limit=1`,
      { signal: AbortSignal.timeout(timeoutMs) },
    )
    if (res.status === 404) continue // no label found — not a failure
    if (!res.ok) throw new Error(`openFDA lookup failed (${res.status})`)
    const data = (await res.json()) as {
      results?: Array<{ drug_interactions?: string[] }>
    }
    const text = data.results?.[0]?.drug_interactions?.[0]
    if (text) {
      warnings.push({ medication: key, warning: text.slice(0, 600) })
    }
  }
  return warnings
}

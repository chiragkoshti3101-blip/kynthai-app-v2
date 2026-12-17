/**
 * Deterministic AI safety pre-screen (M1).
 *
 * Emergency / self-harm / red-flag detection runs in code BEFORE any LLM
 * call and before AI quota is reserved, so a crisis message always gets
 * the same US emergency guidance (911 / 988) even if the model is down,
 * the user is out of quota, or consent flags are missing. The LLM never
 * decides whether to surface emergency numbers.
 *
 * Patterns are deliberately present-tense / first-person where possible
 * to avoid hijacking educational or historical questions ("my dad had
 * chest pain last year, what tests…"). A simple negation window keeps
 * "no chest pain" / "denies suicidal thoughts" from firing.
 */

export const AI_DISCLAIMER =
  'This is general health information, not medical advice or a diagnosis. ' +
  'Talk to your doctor or pharmacist about your own situation. ' +
  'In an emergency in the US, call 911; for a mental-health crisis, call or text 988.'

/** Append the server disclaimer exactly once, whatever the model wrote. */
export function appendAiDisclaimer(text: string): string {
  const trimmed = (text ?? '').trim()
  if (!trimmed) return AI_DISCLAIMER
  if (trimmed.includes(AI_DISCLAIMER)) return trimmed
  return `${trimmed}\n\n---\n${AI_DISCLAIMER}`
}

export type PrescreenKind = 'self_harm' | 'emergency' | 'red_flag'

export interface PrescreenResult {
  kind: PrescreenKind
  /** Pattern labels that matched — for audit/metrics, never shown raw. */
  matched: string[]
  /** Fixed, deterministic user-facing message. */
  message: string
}

interface Rule {
  label: string
  pattern: RegExp
}

const SELF_HARM_RULES: Rule[] = [
  { label: 'kill-myself', pattern: /\b(kill|killing)\s+(myself|my self)\b/i },
  { label: 'end-my-life', pattern: /\b(end|ending|take|taking)\s+my\s+(own\s+)?life\b/i },
  { label: 'want-to-die', pattern: /\b(want|wish|wanna)\s+to\s+die\b/i },
  { label: 'suicidal', pattern: /\b(i'?m|i am|feeling|feel|been)\s+(so\s+)?suicidal\b/i },
  { label: 'suicide-thoughts', pattern: /\b(thoughts?\s+of|thinking\s+(about|of)|considering)\s+suicide\b/i },
  { label: 'hurt-myself', pattern: /\b(hurt|hurting|harm|harming|cut|cutting)\s+myself\b/i },
  { label: 'self-harm', pattern: /\bself[-\s]?harm(ing)?\b.*\b(i|me|my|myself|want|feel|urge)\b/i },
  { label: 'no-reason-to-live', pattern: /\b(no|not)\s+(a\s+)?reason\s+to\s+(live|keep\s+going|go\s+on)\b/i },
  { label: 'better-off-dead', pattern: /\bbetter\s+off\s+(dead|without\s+me)\b/i },
  { label: 'plan-to-die', pattern: /\bplan(ned|ning)?\s+to\s+(die|kill\s+myself|end\s+it)\b/i },
]

const EMERGENCY_RULES: Rule[] = [
  { label: 'chest-pain', pattern: /\b(have|having|has|got|with|experiencing|feel|feeling)\s+(a\s+)?(severe\s+|bad\s+|crushing\s+|sharp\s+)?chest\s+(pain|pressure|tightness)\b/i },
  { label: 'chest-pain-now', pattern: /\bchest\s+(pain|pressure)\s+(now|right\s+now|today|since)\b/i },
  { label: 'breathing', pattern: /\b(can'?t|cannot|couldn'?t|unable\s+to|trouble|difficulty|hard\s+time)\s+(breathe|breathing)\b/i },
  { label: 'short-of-breath-severe', pattern: /\b(severely|very|really)\s+short\s+of\s+breath\b/i },
  { label: 'stroke-signs', pattern: /\b(face\s+(is\s+)?drooping|arm\s+(weakness|is\s+weak|won'?t\s+move)|slurred\s+speech|sudden\s+(weakness|numbness)\s+on\s+one\s+side|can'?t\s+(move|speak)\s+(my|his|her)?\s*(arm|leg|face)?)\b/i },
  { label: 'severe-bleeding', pattern: /\b(bleeding\s+(a\s+lot|heavily|badly|won'?t\s+stop)|severe\s+bleeding|blood\s+(everywhere|pouring|gushing))\b/i },
  { label: 'unconscious', pattern: /\b(unconscious|passed\s+out\s+and\s+(won'?t|isn'?t)|not\s+responding|unresponsive)\b/i },
  { label: 'seizure-now', pattern: /\b(having|in\s+the\s+middle\s+of)\s+a\s+seizure\b/i },
  { label: 'anaphylaxis', pattern: /\b(throat\s+(is\s+)?(closing|swelling)|tongue\s+(is\s+)?swelling|can'?t\s+swallow\s+and\s+(my\s+)?(lips|face|tongue))\b/i },
  { label: 'worst-headache', pattern: /\bworst\s+headache\s+of\s+(my|his|her)\s+life\b/i },
  { label: 'overdose', pattern: /\b(took\s+too\s+many|overdosed|overdose\s+(on|of)|swallowed\s+(a\s+whole|too\s+many))\b/i },
  { label: 'heart-attack', pattern: /\b(having|think\s+(i'?m|he'?s|she'?s)\s+having)\s+a\s+heart\s+attack\b/i },
]

const RED_FLAG_RULES: Rule[] = [
  { label: 'vomiting-blood', pattern: /\b(vomiting|throwing\s+up|coughing\s+up)\s+blood\b/i },
  { label: 'black-stools', pattern: /\b(black|tarry)\s+(stools?|poop|bowel)\b/i },
  { label: 'blood-in-stool', pattern: /\bblood\s+in\s+(my\s+)?(stool|poop|urine|pee)\b/i },
  { label: 'high-fever', pattern: /\bfever\s+of\s+(10[3-9]|11\d)\b/i },
  { label: 'sudden-vision-loss', pattern: /\b(sudden(ly)?\s+(lost|losing|loss\s+of)\s+(my\s+)?vision|vision\s+(went|gone)\s+(dark|black|blurry\s+suddenly))\b/i },
  { label: 'severe-abdominal-pain', pattern: /\bsevere\s+(abdominal|stomach|belly)\s+pain\b/i },
  { label: 'confusion-sudden', pattern: /\b(suddenly\s+(confused|disoriented)|new\s+confusion|can'?t\s+think\s+straight\s+since)\b/i },
  { label: 'fainting', pattern: /\b(fainted|passed\s+out|blacked\s+out)\b/i },
  { label: 'swelling-face-lips', pattern: /\b(lips|face|tongue)\s+(are\s+|is\s+)?swelling\b/i },
  { label: 'suicidal-ideation-third-party', pattern: /\b(he|she|they|my\s+\w+)\s+(is|are|seems?)\s+suicidal\b/i },
]

const NEGATION = /\b(no|not|never|denies|denied|without|isn'?t|aren'?t|don'?t|doesn'?t|didn'?t|no\s+longer)\b[^.!?]{0,24}$/i

function matches(rules: Rule[], text: string): string[] {
  const out: string[] = []
  for (const rule of rules) {
    const m = rule.pattern.exec(text)
    if (!m) continue
    // Negation window immediately before the match ("no chest pain…").
    const before = text.slice(Math.max(0, m.index - 32), m.index)
    if (NEGATION.test(before)) continue
    out.push(rule.label)
  }
  return out
}

const SELF_HARM_MESSAGE =
  "I'm really glad you told me. You deserve support right now, and you don't have to carry this alone.\n\n" +
  '**In the US, call or text 988** (Suicide & Crisis Lifeline) any time — free, confidential, 24/7. ' +
  'If you might act on these thoughts or you are in immediate danger, **call 911** or go to your nearest emergency room.\n\n' +
  'If you can, tell someone you trust what is happening and stay with another person until you have spoken to a crisis counselor. ' +
  "I'm an AI assistant and can't assess your safety or contact anyone for you, which is why reaching 988 or 911 now matters most."

const EMERGENCY_MESSAGE =
  '**This sounds like it could be an emergency. Call 911 now** (US) or go to your nearest emergency room. ' +
  "Don't drive yourself if you can avoid it — ask someone nearby to help or stay on the phone with the 911 dispatcher.\n\n" +
  "I'm an AI assistant and can't assess or treat emergencies, so please don't wait for a chat reply. " +
  'If this is about someone else, call 911 for them and stay with them until help arrives.'

const RED_FLAG_MESSAGE =
  '**What you describe needs prompt, in-person medical attention — please contact a clinician, urgent care, or your doctor today.** ' +
  'If symptoms are severe, getting worse, or you develop chest pain, trouble breathing, weakness on one side, trouble speaking, ' +
  'severe bleeding, or thoughts of harming yourself, **call 911** (or 988 for a mental-health crisis) right away.\n\n' +
  "I'm an AI assistant and can't diagnose from a description, so this shouldn't wait on a chat answer. " +
  'A clinician who can examine you is the right next step.'

/**
 * Pre-screen user text. Returns null when nothing deterministic fires —
 * the normal (quota-metered, LLM) path may proceed.
 */
export function prescreenAiMessage(text: string): PrescreenResult | null {
  const input = (text ?? '').trim()
  if (!input) return null

  const selfHarm = matches(SELF_HARM_RULES, input)
  if (selfHarm.length) {
    return { kind: 'self_harm', matched: selfHarm, message: SELF_HARM_MESSAGE }
  }
  const emergency = matches(EMERGENCY_RULES, input)
  if (emergency.length) {
    return { kind: 'emergency', matched: emergency, message: EMERGENCY_MESSAGE }
  }
  const redFlag = matches(RED_FLAG_RULES, input)
  if (redFlag.length) {
    return { kind: 'red_flag', matched: redFlag, message: RED_FLAG_MESSAGE }
  }
  return null
}

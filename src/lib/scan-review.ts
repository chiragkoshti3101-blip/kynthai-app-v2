/**
 * Prescription-scan import safety (audit H14), shared by the scanner UI
 * and the medication-creation endpoints so the rules cannot drift.
 *
 * A scanned medication may only be imported after per-field review, and
 * never with an illegible/missing dosage or with no dose times. The old
 * flow imported everything verbatim and silently substituted 09:00 for
 * empty times, turning an unreadable prescription into a real schedule.
 */

export interface ScannedMedicationDraft {
  name: string
  dosage: string
  times: string[]
  frequency: string
  instructions: string | null
}

const ILLEGIBLE_RE =
  /not legible|not provided|not specified|unknown|unclear|illegible|n\/a/i

export function isIllegibleDosage(dosage: unknown): boolean {
  return typeof dosage !== 'string' || !dosage.trim() || ILLEGIBLE_RE.test(dosage.trim())
}

export function isValidDoseTime(time: unknown): time is string {
  return typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
}

export interface ScanReviewIssue {
  field: 'name' | 'dosage' | 'times' | 'frequency'
  message: string
}

/** Issues that must be fixed by a human before this draft can be imported. */
export function scanReviewIssues(med: ScannedMedicationDraft): ScanReviewIssue[] {
  const issues: ScanReviewIssue[] = []
  if (!med.name.trim() || ILLEGIBLE_RE.test(med.name.trim())) {
    issues.push({ field: 'name', message: 'Medication name is missing or illegible — enter it from the prescription.' })
  }
  if (isIllegibleDosage(med.dosage)) {
    issues.push({ field: 'dosage', message: 'Dosage was not legible — enter the exact strength from the prescription or ask a pharmacist. It will not be guessed.' })
  }
  const validTimes = (med.times ?? []).filter(isValidDoseTime)
  if (validTimes.length === 0) {
    issues.push({ field: 'times', message: 'No dose times were read — add the time(s) from the prescription. No default time will be substituted.' })
  }
  if (!med.frequency.trim() || ILLEGIBLE_RE.test(med.frequency.trim())) {
    issues.push({ field: 'frequency', message: 'Frequency was not specified — confirm how often this is taken.' })
  }
  return issues
}

export function isImportableScannedMedication(med: ScannedMedicationDraft): boolean {
  return scanReviewIssues(med).length === 0
}

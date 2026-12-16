'use client'

import { useRef, useState } from 'react'
import {
  ScanLine,
  Loader2,
  Upload,
  CheckCircle2,
  Plus,
  FileText,
  AlertTriangle,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { MedicalDisclaimer } from '@/components/kynthai/medical-disclaimer'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { useToast } from '@/hooks/use-toast'
import {
  scanReviewIssues,
  type ScannedMedicationDraft,
} from '@/lib/scan-review'

interface ScanResult {
  medications: ScannedMedicationDraft[]
  prescriber: string | null
  date: string | null
  notes: string | null
  confidence: string
  warning: string
  reviewRequired?: boolean
}

interface Draft extends ScannedMedicationDraft {
  /** Human confirmed every field against the original prescription. */
  reviewed: boolean
  removed: boolean
}

export function PrescriptionScanner({ onImported }: { onImported?: () => void }) {
  const [preview, setPreview] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)
  const [result, setResult] = useState<ScanResult | null>(null)
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [importing, setImporting] = useState(false)
  const [importProgress, setImportProgress] = useState('')
  const [savedCount, setSavedCount] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast({ title: 'Please upload an image', variant: 'destructive' })
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      toast({
        title: 'Image too large',
        description: 'Please use an image under 8MB.',
        variant: 'destructive',
      })
      return
    }
    const reader = new FileReader()
    reader.onloadend = () => {
      const dataUri = reader.result as string
      setPreview(dataUri)
      setResult(null)
      setDrafts([])
      setSavedCount(0)
      scan(dataUri)
    }
    reader.readAsDataURL(file)
  }

  const scan = async (dataUri: string) => {
    setScanning(true)
    try {
      const res = await fetch('/api/prescription-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: dataUri }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Scan failed')
      }
      const scanResult = data.result as ScanResult
      setResult(scanResult)
      // H14: every scanned med starts unreviewed; nothing imports until a
      // human checks/edits each field and confirms.
      setDrafts(
        (scanResult.medications ?? []).map((med) => ({
          ...med,
          times: [...(med.times ?? [])],
          reviewed: false,
          removed: false,
        })),
      )
      toast({
        title: 'Prescription scanned — review required',
        description: `${scanResult.medications.length} medication(s) found. Check every field before importing.`,
      })
    } catch (e) {
      toast({
        title: 'Scan failed',
        description: e instanceof Error ? e.message : 'Unknown error',
        variant: 'destructive',
      })
    } finally {
      setScanning(false)
    }
  }

  const updateDraft = (index: number, patch: Partial<Draft>) => {
    setDrafts((prev) =>
      prev.map((draft, i) =>
        i === index
          ? // Any edit invalidates the previous confirmation.
            { ...draft, ...patch, reviewed: patch.reviewed ?? false }
          : draft,
      ),
    )
  }

  const activeDrafts = drafts.filter((d) => !d.removed)
  const importable = activeDrafts.filter(
    (d) => d.reviewed && scanReviewIssues(d).length === 0,
  )
  const blockedCount = activeDrafts.length - importable.length

  const importReviewed = async () => {
    if (importable.length === 0) return
    setImporting(true)
    setImportProgress('')
    let count = 0
    const failures: string[] = []
    for (let i = 0; i < importable.length; i++) {
      const med = importable[i]!
      setImportProgress(`Importing ${i + 1} of ${importable.length}...`)
      try {
        const res = await fetch('/api/medications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: med.name.trim(),
            dosage: med.dosage.trim(),
            times: med.times,
            frequency: med.frequency.trim(),
            instructions: med.instructions,
            color: 'emerald',
          }),
        })
        if (res.ok) count++
        else {
          const data = await res.json().catch(() => ({}))
          failures.push(`${med.name}: ${data.error || 'import failed'}`)
        }
      } catch {
        failures.push(`${med.name}: network error`)
      }
    }
    setImportProgress('')
    setImporting(false)
    setSavedCount(count)
    toast({
      title: `${count} medication(s) imported`,
      description: failures.length
        ? failures.join(' ')
        : 'Review them in your Medications list.',
      variant: failures.length ? 'destructive' : undefined,
    })
    if (count > 0) onImported?.()
  }

  const reset = () => {
    setPreview(null)
    setResult(null)
    setDrafts([])
    setSavedCount(0)
  }

  const confidenceBadge = (c: string) => {
    if (c === 'high') return 'default'
    if (c === 'medium') return 'secondary'
    return 'destructive'
  }

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleFile(f)
        }}
      />

      {!preview ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full border-2 border-dashed border-primary/40 rounded-xl py-6 flex flex-col items-center gap-2 hover:border-primary hover:bg-primary/5 transition"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ScanLine className="h-5 w-5" />
          </div>
          <div className="text-center">
            <p className="font-medium text-sm">Scan prescription</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              AI extracts medications — you review every field before anything is saved
            </p>
          </div>
        </button>
      ) : (
        <Card>
          <CardContent className="p-3 space-y-3">
            <div className="relative rounded-lg overflow-hidden border bg-muted/30">
              <img
                src={preview}
                alt="Prescription"
                className="w-full max-h-48 object-contain"
              />
              {scanning && (
                <div className="absolute inset-0 bg-background/60 flex flex-col items-center justify-center gap-2">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  <p className="text-xs font-medium">Scanning prescription...</p>
                </div>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => inputRef.current?.click()}
                disabled={scanning}
                className="flex-1"
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="ml-1">New image</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={reset}
                disabled={scanning}
              >
                Clear
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {scanning && !result && (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full rounded-lg" />
          <Skeleton className="h-16 w-full rounded-lg" />
        </div>
      )}

      {result && (
        <div className="space-y-3">
          {(result.prescriber || result.date) && (
            <Card>
              <CardContent className="p-3 flex items-center gap-2 flex-wrap">
                <FileText className="h-4 w-4 text-primary" />
                {result.prescriber && (
                  <span className="text-xs text-muted-foreground">
                    Prescriber: <span className="font-medium text-foreground">{result.prescriber}</span>
                  </span>
                )}
                {result.date && (
                  <span className="text-xs text-muted-foreground">
                    Date: <span className="font-medium text-foreground">{result.date}</span>
                  </span>
                )}
                <Badge variant={confidenceBadge(result.confidence)} className="ml-auto text-[0.625rem]">
                  {result.confidence} confidence
                </Badge>
              </CardContent>
            </Card>
          )}

          {activeDrafts.length === 0 ? (
            <Card className="border-amber-500/30 bg-amber-500/5">
              <CardContent className="p-4 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-sm">{result.notes || result.warning}</p>
              </CardContent>
            </Card>
          ) : (
            <>
              <p className="text-xs font-semibold text-muted-foreground">
                {activeDrafts.length} medication(s) detected — review and edit every
                field against the original prescription before importing. Nothing
                is saved yet.
              </p>
              <div className="space-y-2">
                {drafts.map((med, i) => {
                  if (med.removed) return null
                  const issues = scanReviewIssues(med)
                  return (
                    <Card key={i} className={issues.length ? 'border-amber-500/40' : undefined}>
                      <CardContent className="p-3 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold">Medication {i + 1}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => updateDraft(i, { removed: true })}
                            aria-label={`Remove medication ${i + 1} from import`}
                          >
                            <Trash2 className="h-4 w-4" />
                            <span className="ml-1">Remove</span>
                          </Button>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label htmlFor={`scan-name-${i}`}>Name *</Label>
                            <Input
                              id={`scan-name-${i}`}
                              value={med.name}
                              onChange={(e) => updateDraft(i, { name: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor={`scan-dosage-${i}`}>Dosage / strength *</Label>
                            <Input
                              id={`scan-dosage-${i}`}
                              value={med.dosage}
                              onChange={(e) => updateDraft(i, { dosage: e.target.value })}
                              placeholder="e.g. 500 mg"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor={`scan-frequency-${i}`}>Frequency *</Label>
                            <Input
                              id={`scan-frequency-${i}`}
                              value={med.frequency}
                              onChange={(e) => updateDraft(i, { frequency: e.target.value })}
                              placeholder="e.g. Once daily"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor={`scan-instructions-${i}`}>Instructions</Label>
                            <Input
                              id={`scan-instructions-${i}`}
                              value={med.instructions ?? ''}
                              onChange={(e) =>
                                updateDraft(i, { instructions: e.target.value || null })
                              }
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label>Dose times *</Label>
                          <div className="flex flex-wrap items-center gap-2">
                            {med.times.map((time, timeIndex) => (
                              <span key={timeIndex} className="flex items-center gap-1">
                                <Input
                                  type="time"
                                  aria-label={`Dose time ${timeIndex + 1} for medication ${i + 1}`}
                                  value={time}
                                  onChange={(e) => {
                                    const times = [...med.times]
                                    times[timeIndex] = e.target.value
                                    updateDraft(i, { times })
                                  }}
                                  className="w-32"
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  aria-label={`Remove dose time ${timeIndex + 1}`}
                                  onClick={() =>
                                    updateDraft(i, {
                                      times: med.times.filter((_, t) => t !== timeIndex),
                                    })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </span>
                            ))}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => updateDraft(i, { times: [...med.times, '08:00'] })}
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span className="ml-1">Add time</span>
                            </Button>
                          </div>
                          {med.times.length === 0 && (
                            <p className="text-xs text-amber-700 dark:text-amber-400">
                              No times were read from the prescription. Add the
                              prescribed time(s) — no default will be substituted.
                            </p>
                          )}
                        </div>
                        {issues.length > 0 && (
                          <ul className="list-disc space-y-1 pl-5 text-xs text-amber-700 dark:text-amber-400">
                            {issues.map((issue) => (
                              <li key={issue.field}>{issue.message}</li>
                            ))}
                          </ul>
                        )}
                        <label className="flex items-start gap-2 text-xs leading-relaxed">
                          <Checkbox
                            checked={med.reviewed}
                            disabled={issues.length > 0}
                            onCheckedChange={(v) => updateDraft(i, { reviewed: Boolean(v) })}
                            className="mt-0.5"
                          />
                          <span>
                            I checked the name, dosage, frequency, times and
                            instructions against the original prescription.
                          </span>
                        </label>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>

              <div className="flex items-start gap-2 rounded-lg bg-amber-500/10 p-2.5 text-amber-700 dark:text-amber-400">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <p className="text-xs">{result.warning}</p>
              </div>

              {savedCount > 0 ? (
                <Card className="border-emerald-500/30 bg-emerald-500/5">
                  <CardContent className="p-3 flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    {savedCount} medication(s) imported successfully
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-2">
                  <Button
                    onClick={importReviewed}
                    disabled={importing || importable.length === 0}
                    className="w-full bg-primary"
                  >
                    {importing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    <span className="ml-1">
                      {importing
                        ? 'Importing...'
                        : `Import ${importable.length} reviewed medication(s)`}
                    </span>
                  </Button>
                  {blockedCount > 0 && (
                    <p className="text-xs text-center text-muted-foreground">
                      {blockedCount} medication(s) still need review or fixes
                      before they can be imported.
                    </p>
                  )}
                  {importing && importProgress && (
                    <p className="text-xs text-center text-muted-foreground">{importProgress}</p>
                  )}
                </div>
              )}
              <MedicalDisclaimer compact />
            </>
          )}
        </div>
      )}
    </div>
  )
}

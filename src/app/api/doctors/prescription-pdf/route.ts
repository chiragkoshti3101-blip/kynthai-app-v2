import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { rateLimit, sanitizeText } from '@/lib/security'
import { requireAuth, requireAuthWithCsrf, jsonError, jsonOk, readJson } from '@/lib/api-helpers'
import { logAudit } from '@/lib/auth'
import { escapeHtml } from '@/lib/validations/sanitize'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s
}
export const dynamic = 'force-dynamic'

/** Alias for backwards-compat — prefer escapeHtml in new code */
const esc = escapeHtml

// POST /api/doctors/prescription-pdf
// Returns a real branded PDF prescription (A4).
export async function POST(req: NextRequest) {
  const limited = rateLimit(req)
  if (limited) return limited

  const { response, user } = await requireAuthWithCsrf(req)
  if (response || !user) return response!
  const u = user!

  const isDoctor = user.role === 'doctor'
  const isPatient = user.role === 'patient'
  await logAudit(user.id, isDoctor ? 'doctor.prescription.pdf' : 'patient.prescription.pdf', {
    resourceType: 'Prescription',
  })
  if (!isDoctor && !isPatient) {
    return jsonError('Only the issuing doctor or the patient may download this prescription', 403)
  }

  const body = await readJson<{ prescriptionId: string }>(req)
  if (!body?.prescriptionId) return jsonError('prescriptionId is required', 400)

  const prescription = await db.prescription.findUnique({
    where: { id: body.prescriptionId },
    include: { doctor: { include: { user: true } }, patient: true },
  })
  if (!prescription) return jsonError('Prescription not found', 404)
  if (isDoctor && prescription.doctor.userId !== user.id) return jsonError('Forbidden', 403)
  if (isPatient && prescription.patientId !== user.id) return jsonError('Forbidden', 403)

  const doctor = prescription.doctor
  const patient = prescription.patient
  const meds = JSON.parse(prescription.medications || '[]') as Array<{
    name: string
    dosage: string
    frequency: string
    instructions?: string
  }>

  const dateStr = prescription.createdAt.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const followUpStr = prescription.followUpDate
    ? prescription.followUpDate.toLocaleDateString('en-US', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '—'

  const pdfDoc = await PDFDocument.create()
  const page = pdfDoc.addPage([595.28, 841.89]) // A4
  const { width, height } = page.getSize()
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const emerald = rgb(0.02, 0.5, 0.37)
  const gray = rgb(0.42, 0.45, 0.48)

  let y = height - 64
  page.drawText('KYNTHAI', { x: 48, y, size: 18, font: bold, color: emerald })
  page.drawText('Prescription', { x: 48, y: y - 22, size: 11, font, color: gray })
  page.drawText(`Rx#${(prescription.id || '').slice(0, 8).toUpperCase()}`, { x: width - 170, y, size: 11, font: bold, color: emerald })
  page.drawText(dateStr, { x: width - 170, y: y - 18, size: 9, font, color: gray })

  y -= 56
  page.drawText('PRESCRIBER', { x: 48, y, size: 8, font: bold, color: gray })
  y -= 16
  page.drawText(doctor?.user?.name || 'Licensed provider', { x: 48, y, size: 11, font: bold, color: rgb(0, 0, 0) })
  y -= 14
  page.drawText(doctor?.specialization || '', { x: 48, y, size: 9, font, color: gray })

  y -= 26
  page.drawText('PATIENT', { x: 48, y, size: 8, font: bold, color: gray })
  y -= 16
  page.drawText(patient?.name || 'Patient', { x: 48, y, size: 11, font: bold, color: rgb(0, 0, 0) })
  if (patient?.email) { y -= 14; page.drawText(patient.email, { x: 48, y, size: 9, font, color: gray }) }

  y -= 30
  page.drawText('MEDICATIONS', { x: 48, y, size: 8, font: bold, color: gray })
  y -= 10
  const cols = [48, 300, 390, 480]
  const headers = ['Medication', 'Dosage', 'Frequency', 'Instructions']
  page.drawRectangle({ x: 44, y: y - 6, width: width - 88, height: 18, color: rgb(0.95, 0.97, 0.96) })
  headers.forEach((h, i) => page.drawText(h, { x: cols[i], y, size: 8, font: bold, color: emerald }))
  y -= 20
  meds.forEach((m, i) => {
    if (y < 90) return
    page.drawText(String(i + 1), { x: 48, y, size: 8, font, color: gray })
    page.drawText(truncate(String(m.name ?? ''), 34), { x: 66, y, size: 9, font: bold })
    page.drawText(truncate(String(m.dosage ?? ''), 14), { x: 300, y, size: 9, font })
    page.drawText(truncate(String(m.frequency ?? ''), 14), { x: 390, y, size: 9, font })
    page.drawText(truncate(String(m.instructions ?? '—'), 16), { x: 480, y, size: 8, font, color: gray })
    y -= 18
  })

  y -= 16
  if (prescription.notes) {
    page.drawText('NOTES', { x: 48, y, size: 8, font: bold, color: gray })
    y -= 14
    prescription.notes.split('\n').slice(0, 6).forEach((line) => {
      if (y < 60) return
      page.drawText(truncate(line, 95), { x: 48, y, size: 9, font })
      y -= 13
    })
  }

  page.drawText('Generated by Kynthai · This document is a printable copy of an electronic prescription.',
    { x: 48, y: 36, size: 7, font, color: gray })

  const pdfBytes = await pdfDoc.save()
  const rxId = (prescription.id || 'rx').slice(0, 8)
  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="kynthai-prescription-${rxId}.pdf"`,
      'Cache-Control': 'no-store',
    },
  })
}

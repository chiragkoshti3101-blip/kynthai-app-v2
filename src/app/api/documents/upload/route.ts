// src/app/api/documents/upload/route.ts
// Upload medical document with encryption

import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, requireAuth } from '@/lib/auth';
import { db } from '@/lib/db';
import { checkCsrf } from '@/lib/csrf';
import { rateLimit, sanitizeText } from '@/lib/security';
import { encryptFile, generateFileId, sanitizeFilename } from '@/lib/encryption';
import { uploadMedicalDocument, deleteMedicalDocument } from '@/lib/storage';
import { DocumentType, DocumentCategory, DocumentVisibility } from '@prisma/client';
import { logger } from '@/lib/logger';
import { scanBuffer, isAntivirusRequired } from '@/lib/antivirus';
import { inspectDocumentContent } from '@/lib/document-content-check';
import {
  validateUploadBinding,
  inspectZipArchive,
  UPLOAD_DAILY_MAX_FILES,
  UPLOAD_DAILY_MAX_BYTES,
} from '@/lib/upload-validation';
import { logAudit } from '@/lib/auth';
import { entitlementsFor } from '@/lib/entitlements';
import { resolveUsageAccount } from '@/lib/usage-caps';

const MAX_FILE_SIZE = 50 * 1024 * 1024; // absolute ceiling; per-type caps in upload-validation
const ALLOWED_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/tiff',
  'application/dicom',
  'application/zip',
  'text/plain',
];

export async function POST(req: NextRequest) {
  try {
    // SECURITY: uploads are state-changing and store sensitive health data —
    // enforce CSRF (double-submit token) + per-IP rate limiting before anything else.
    const csrfErr = await checkCsrf(req);
    if (csrfErr) return csrfErr;
    const limited = rateLimit(req, 20, 60000);
    if (limited) return limited;

    const user = await requireAuth();

    const formData = await req.formData();
    const file = formData.get('file') as File;
    const type = formData.get('type') as unknown as DocumentType;
    const category = (formData.get('category') as unknown as DocumentCategory) || 'CLINICAL';
    const title = formData.get('title') as string;
    const description = formData.get('description') as string || '';
    const visibility = (formData.get('visibility') as unknown as DocumentVisibility) || 'PRIVATE';
    const familyId = formData.get('familyId') as string || null;
    const providerRole = formData.get('providerRole') as string | null;
    const providerSlot = formData.get('providerSlot') as string | null;

    // SECURITY: sharedWith is a JSON array of user IDs — validate strictly.
    // Never trust client JSON blindly (malformed payloads would 500; oversized
    // arrays would bloat the row).
    let sharedWith: string[] = [];
    const sharedWithRaw = formData.get('sharedWith');
    if (sharedWithRaw) {
      try {
        const parsed = JSON.parse(sharedWithRaw as string);
        if (!Array.isArray(parsed)) {
          return NextResponse.json({ error: 'sharedWith must be an array' }, { status: 400 });
        }
        sharedWith = parsed.filter((x): x is string => typeof x === 'string').slice(0, 50);
      } catch {
        return NextResponse.json({ error: 'sharedWith must be valid JSON' }, { status: 400 });
      }
    }

    // Validate file
    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'File too large (max 50MB)' }, { status: 400 });
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json({ error: 'File type not allowed' }, { status: 400 });
    }
    if (!type || !Object.values(DocumentType).includes(type)) {
      return NextResponse.json({ error: 'Invalid document type' }, { status: 400 });
    }
    if (type === 'CERTIFICATE') {
      const validSlots = providerRole === 'doctor'
        ? ['license', 'degree', 'id', 'photo']
        : providerRole === 'lab'
          ? ['license', 'clia', 'business_insurance', 'photo']
          : [];
      if (!validSlots.includes(providerSlot || '')) {
        return NextResponse.json({ error: 'Provider role and certification slot are required' }, { status: 400 });
      }
      if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
        return NextResponse.json({ error: 'Certification files must be PDF, JPEG, or PNG' }, { status: 400 });
      }
      if (category !== 'ADMINISTRATIVE' || visibility !== 'PRIVATE' || file.size > 5 * 1024 * 1024) {
        return NextResponse.json({ error: 'Certification uploads must be private administrative files no larger than 5 MB' }, { status: 400 });
      }
    }
    if (!Object.values(DocumentCategory).includes(category)) {
      return NextResponse.json({ error: 'Invalid document category' }, { status: 400 });
    }
    if (!Object.values(DocumentVisibility).includes(visibility)) {
      return NextResponse.json({ error: 'Invalid visibility' }, { status: 400 });
    }

    // M10: magic bytes, declared MIME, and extension must all agree, with
    // per-type size caps (text 1 MB, zip 20 MB, pdf/image 10 MB, ...).
    const fileBufferEarly = Buffer.from(await file.arrayBuffer());
    const binding = validateUploadBinding({
      buffer: fileBufferEarly,
      declaredMime: file.type,
      filename: file.name,
      allowed: ['pdf', 'jpeg', 'png', 'tiff', 'dicom', 'zip', 'text'],
    });
    if (!binding.ok) {
      return NextResponse.json(
        { error: binding.error ?? 'File content does not match the declared file type', code: binding.code },
        { status: 400 }
      );
    }
    if (binding.detected === 'zip') {
      const zip = inspectZipArchive(fileBufferEarly);
      if (!zip.ok) {
        return NextResponse.json(
          { error: zip.error ?? 'Archive rejected', code: zip.code },
          { status: 400 }
        );
      }
    }

    // Verify family membership or ownership if familyId is provided.
    // Owners may not have a FamilyMember row, but must still be able to
    // publish a FAMILY-visible document for their own family.
    if (familyId) {
      const [membership, family] = await Promise.all([
        db.familyMember.findFirst({
          where: { familyId, userId: user.id, inviteStatus: 'accepted' },
        }),
        db.family.findUnique({ where: { id: familyId }, select: { ownerId: true } }),
      ]);
      if (!membership && family?.ownerId !== user.id) {
        return NextResponse.json({ error: 'Not a member of this family' }, { status: 403 });
      }
    }

    const fileBuffer = fileBufferEarly;

    // M10 per-user daily quota (count + bytes) before storing anything.
    const dayStart = new Date();
    dayStart.setUTCHours(0, 0, 0, 0);
    const todays = await db.medicalDocument.findMany({
      where: { uploadedById: user.id, uploadedAt: { gte: dayStart } },
      select: { fileSize: true },
      take: UPLOAD_DAILY_MAX_FILES + 1,
    });
    const todaysBytes = todays.reduce((sum, d) => sum + (d.fileSize ?? 0), 0);
    if (todays.length >= UPLOAD_DAILY_MAX_FILES || todaysBytes + file.size > UPLOAD_DAILY_MAX_BYTES) {
      return NextResponse.json(
        { error: 'Daily upload limit reached. Try again tomorrow.', code: 'UPLOAD_QUOTA_EXCEEDED' },
        { status: 429 }
      );
    }

    // Fair-use storage quota per plan (250MB Free / 2GB Plus / 10GB Family,
    // pooled on the family owner for Family Pro members).
    const tierRow = await db.user.findUnique({ where: { id: user.id }, select: { subscriptionTier: true } });
    const usageAccount = await resolveUsageAccount({ id: user.id, subscriptionTier: tierRow?.subscriptionTier });
    const storageCap = entitlementsFor(usageAccount.tier).monthlyCaps.storageBytes;
    const stored = await db.medicalDocument.aggregate({
      where: { uploadedById: usageAccount.accountId },
      _sum: { fileSize: true },
    });
    if ((stored._sum.fileSize ?? 0) + file.size > storageCap) {
      return NextResponse.json(
        { error: 'Storage limit for your plan reached. Delete old documents or upgrade for more storage.', code: 'STORAGE_QUOTA_EXCEEDED', limitReached: true },
        { status: 429 }
      );
    }

    // Static content checks need no engine, so they run first and are the
    // active-content defence on hosts where a scanner is not installed.
    const content = inspectDocumentContent(fileBuffer, file.type);
    if (content.blocking.length > 0) {
      await logAudit(user.id, 'document.upload.rejected_content', {
        resourceType: 'MedicalDocument',
      });
      logger.warn('documents.upload.rejected_content', {
        codes: content.blocking.map((finding) => finding.code),
        mimeType: file.type,
      });
      return NextResponse.json(
        {
          error:
            'This file contains active content and cannot be uploaded. Please upload a plain PDF, JPEG, PNG or TIFF.',
        },
        { status: 400 },
      );
    }
    if (content.advisory.length > 0) {
      logger.warn('documents.upload.content_advisory', {
        codes: content.advisory.map((finding) => finding.code),
        mimeType: file.type,
      });
    }

    const verdict = await scanBuffer(fileBuffer, file.name);
    if (verdict.infected) {
      // Audit stores the resource type only: filenames and scanner detail can
      // themselves reveal a diagnosis, so they stay out of the audit trail.
      await logAudit(user.id, 'document.upload.rejected_malware', {
        resourceType: 'MedicalDocument',
      });
      return NextResponse.json(
        { error: 'This file was flagged as potentially malicious and was not uploaded.' },
        { status: 400 },
      );
    }
    if (isAntivirusRequired() && !verdict.clean) {
      // M10 fail-closed: missing scanner != clean. KYNTHAI_REQUIRE_AV=0 is
      // the explicit operator opt-out for static-checks-only deployments.
      await logAudit(user.id, 'document.upload.rejected_av_unavailable', {
        resourceType: 'MedicalDocument',
      });
      return NextResponse.json(
        { error: 'Secure malware scanning is temporarily unavailable. Please try again later.', code: 'MALWARE_SCANNER_UNAVAILABLE' },
        { status: 503 },
      );
    }

    // Encrypt file
    const { encryptedData, iv, salt, authTag } = encryptFile(fileBuffer);

    // Generate file ID and path
    const fileId = generateFileId();
    const fileExt = binding.canonicalExtension ?? 'bin';

    // Upload to Supabase Storage
    const { path: storagePath, error: uploadError } = await uploadMedicalDocument(
      user.id,
      type.toLowerCase(),
      fileId,
      fileExt,
      encryptedData,
      {
        mimeType: file.type,
        uploadedBy: user.id,
      }
    );

    if (uploadError) {
      return NextResponse.json({ error: 'Upload failed: ' + uploadError }, { status: 500 });
    }

    // Store encryption metadata (iv:salt:authTag as base64)
    const encryptionKey = `${iv.toString('base64')}:${salt.toString('base64')}:${authTag.toString('base64')}`;

    // Create database record
    let document;
    try {
      document = await db.medicalDocument.create({
      data: {
        userId: user.id,
        uploadedById: user.id,
        familyId,
        type,
        category,
        title:
          type === 'CERTIFICATE'
            ? `${providerRole} certification — ${providerSlot}`
            : sanitizeText(title || file.name, 200) || file.name,
        description:
          type === 'CERTIFICATE'
            ? JSON.stringify({ provider: providerRole, slot: providerSlot })
            : description,
        mimeType: file.type,
        fileSize: file.size,
        storagePath,
        bucket: 'medical-documents',
        encrypted: true,
        encryptionKey,
        visibility,
        sharedWith,
      },
    });

    } catch (error) {
      // The database is the source of truth; never retain an orphaned PHI blob.
      const cleanup = await deleteMedicalDocument(storagePath);
      if (!cleanup.success) logger.phiSafeError(new Error('Orphaned document cleanup failed'), 'documents.upload.cleanup');
      throw error;
    }

    // Audit log
    await db.auditLog.create({
      data: {
        userId: user.id,
        action: 'document.upload',
        category: 'modification',
        resourceType: 'MedicalDocument',
        resourceId: document.id,
        httpMethod: 'POST',
        httpPath: '/api/documents/upload',
        statusCode: 200,
        outcome: 'success',
        details: `Uploaded ${type}: ${title || file.name}`,
        metadata: JSON.stringify({ fileSize: file.size, mimeType: file.type }),
      },
    });

    return NextResponse.json({
      success: true,
      document: {
        id: document.id,
        title: document.title,
        type: document.type,
        fileSize: document.fileSize,
        uploadedAt: document.uploadedAt,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    logger.phiSafeError(error, 'documents.upload');
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

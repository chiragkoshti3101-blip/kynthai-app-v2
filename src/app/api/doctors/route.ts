import { db } from '@/lib/db'
import { DEMO_ROLE_NAMES } from '@/lib/display-name'
import { NextRequest } from 'next/server';
import { sanitizeText, rateLimit } from '@/lib/security';
import { encrypt, decryptValue } from '@/lib/encryption';
import { checkCsrf } from '@/lib/csrf';
import { jsonError, jsonOk, readJson, audit, parseJsonCol, requireAuth, ensureDatabase } from '@/lib/api-helpers';
import { verifyNpi, type NpiResult } from '@/lib/npi-verify';
import { validateProviderDocuments } from '@/lib/provider-documents';
import { REQUIRED_DOCUMENTS, screenProviderWithAi, serializeScreen } from '@/lib/provider-verification';

export const dynamic = 'force-dynamic';

// consultationFee is stored in cents everywhere; display in dollars.
function displayFee(cents: number): number {
  return Math.round(cents) / 100;
}

// GET /api/doctors
export async function GET(req: NextRequest) {
  const limited = rateLimit(req);
  if (limited) return limited;

  const sp = req.nextUrl.searchParams;
  const specialization = sp.get('specialization')?.trim();
  const city = sp.get('city')?.trim();
  const search = sp.get('search')?.trim();
  const cursor = sp.get('cursor')?.trim() || undefined;
  const searchLimit = sp.get('limit')?.trim() || undefined;
  const userId = sp.get('userId')?.trim();

  // If userId is provided, return that user's doctor profile
  if (userId) {
    const { response, user: session } = await requireAuth(req);
    if (response || !session || session.id !== userId) return response || jsonError('Unauthorized', 401);
    
    const profile = await db.doctorProfile.findFirst({ where: { userId } })
    if (!profile) return jsonError('Not found', 404)
    return jsonOk({
      id: profile.id,
      userId: profile.userId,
      name: session.name?.trim() || 'Provider',
      needsDirectoryName: !session.name?.trim() && !session.isDemo,
      specialization: profile.specialization,
      licenseNumber: profile.licenseNumber,
      experience: profile.experience,
      consultationFee: displayFee(profile.consultationFee),
      city: profile.city,
      bio: profile.bio,
      videoCallEnabled: profile.videoCallEnabled,
      verified: profile.verified,
      verificationStatus: profile.verificationStatus,
      rejectionReason: profile.rejectionReason,
      rating: profile.rating,
      reviewCount: profile.reviewCount,
      subscriptionTier: profile.subscriptionTier,
      avatarColor: profile.avatarColor,
      degreeType: profile.degreeType,
      medicalCouncil: profile.medicalCouncil,
    })
  }

  // Server-side adapter access: public RLS grants are not required.
  try {
    // PERF/CORRECTNESS: search in the database, not over the first 100
    // in-memory rows — the directory previously truncated silently above
    // 100 providers. take is now a real page size with cursor pagination.
    const limit = Math.min(Number(searchLimit) || 50, 100)
    if (!Number.isInteger(limit) || limit < 1) return jsonError('Invalid result limit', 400)
    const where: Record<string, unknown> = { verified: true }
    if (specialization) where.specialization = { contains: specialization, mode: 'insensitive' }
    if (city) where.city = { contains: city, mode: 'insensitive' }
    if (search) {
      where.OR = [
        { specialization: { contains: search, mode: 'insensitive' } },
        { city: { contains: search, mode: 'insensitive' } },
        { bio: { contains: search, mode: 'insensitive' } },
      ]
    }
    // A malformed cursor made Prisma throw, which surfaced as an opaque 500.
    // Reject it as a client error instead.
    if (cursor && !/^(?:[0-9a-fA-F-]{8,64}|c[a-z0-9]{24})$/.test(cursor)) {
      return jsonError('Invalid pagination cursor', 400, 'INVALID_CURSOR')
    }
    const candidates = await db.doctorProfile.findMany({
      where,
      take: limit,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      orderBy: { id: 'asc' },
      select: {
        id: true, userId: true, specialization: true, consultationFee: true,
        city: true, bio: true, experience: true, videoCallEnabled: true,
        rating: true, reviewCount: true, avatarColor: true, subscriptionTier: true,
      },
    })
    const nextCursor = candidates.length === limit ? candidates[candidates.length - 1].id : null
    // Two bounded batches replace one private account read per listing.
    // Demo profiles always use the public role label. Only real accounts
    // participate in the name query, with the filter enforced by the database.
    const userIds = [...new Set(candidates.map((d: { userId: string }) => d.userId))]
    const names = new Map<string, string>()
    if (userIds.length) {
      const [real, demo] = await Promise.all([
        db.user.findMany({
          where: { id: { in: userIds }, isDemo: false },
          select: { id: true, name: true },
        }),
        db.user.findMany({
          where: { id: { in: userIds }, isDemo: true },
          select: { id: true },
        }),
      ])
      for (const u of real) if (u.name?.trim()) names.set(u.id, u.name.trim())
      for (const u of demo) names.set(u.id, DEMO_ROLE_NAMES.doctor)
    }
    const doctors = candidates

    // PERF: return a header cursor rather than changing the response shape —
    // existing clients parse this as an array.
    const res = jsonOk(
      doctors.map((d: any) => ({
        id: d.id,
        userId: d.userId,
        name: names.get(d.userId) || 'Provider',
        specialization: d.specialization,
        consultationFee: displayFee(d.consultationFee),
        city: d.city,
        bio: d.bio,
        experience: d.experience,
        videoCallEnabled: d.videoCallEnabled,
        rating: d.rating,
        reviewCount: d.reviewCount,
        avatarColor: d.avatarColor,
        subscriptionTier: d.subscriptionTier,
        available: true,
      })),
    )
    if (nextCursor) res.headers.set('X-Next-Cursor', nextCursor)
    return res
  } catch (err: any) {
    return jsonError('Doctor query failed', 500)
  }
}

// POST /api/doctors
export async function POST(req: NextRequest) {
  const csrfError = await checkCsrf(req);
  if (csrfError) return csrfError;

  const limited = rateLimit(req);
  if (limited) return limited;

  const { response, user: session } = await requireAuth(req);
  if (response || !session) return response!;
  if (session.role !== 'doctor')
    return jsonError('Only doctor accounts may create a doctor profile', 403);

  const body = await readJson<{
    userId?: string;
    email?: string;
    name?: string;
    specialization?: string;
    licenseNumber?: string;
    experience?: number;
    consultationFee?: number;
    city?: string;
    bio?: string;
    videoCallEnabled?: boolean;
    documents?: Record<string, { id?: string } | null>;
    ssnLikeId?: string;
    taxId?: string;
    degreeType?: string;
    medicalCouncil?: string;
    npiNumber?: string;
    state?: string;
  }>(req);
  if (!body) return jsonError('Invalid JSON', 400);

  if (body.userId && body.userId !== session.id) {
    return jsonError('You can only submit your own profile', 403);
  }

  const specialization = sanitizeText(body.specialization, 80);
  const licenseNumber = sanitizeText(body.licenseNumber, 60);
  const city = sanitizeText(body.city, 60);
  const bio = sanitizeText(body.bio, 2000);
  const experience = Number(body.experience) || 0;
  const consultationFee = Number(body.consultationFee) || 0;
  const degreeType = sanitizeText(body.degreeType, 40);
  const medicalCouncil = sanitizeText(body.medicalCouncil, 80);
  const state = sanitizeText(body.state, 2).toUpperCase();

  if (!specialization) return jsonError('Specialization is required', 400);
  if (!licenseNumber) return jsonError('License number is required', 400);
  if (!city) return jsonError('City is required', 400);
  if (!state) return jsonError('State is required (2-letter US state where you are licensed)', 400);

  const npiNumber = sanitizeText(body.npiNumber, 20) || null;

  // Documents must be real encrypted CERTIFICATE records owned by this account.
  const docCheck = await validateProviderDocuments(body.documents ?? {}, session.id, 'doctor');
  if ('error' in docCheck) return jsonError(docCheck.error, 400, 'INVALID_DOCUMENTS');
  const uploadedSlots = docCheck.documents.map((d) => d.slot);
  const missingDocs = REQUIRED_DOCUMENTS.doctor.filter((d) => !uploadedSlots.includes(d.id));
  if (missingDocs.length > 0) {
    return jsonError(
      `Upload the required verification documents before submitting: ${missingDocs.map((d) => d.label).join(', ')}`,
      400,
      'DOCUMENTS_REQUIRED',
      { missing: missingDocs.map((d) => d.id) },
    );
  }

  // Automated pre-screen: duplicate license across accounts, license shape,
  // state/city, NPI checksum, then the CMS NPPES registry as a second source.
  const duplicate = await db.doctorProfile.findFirst({
    where: { licenseNumber, NOT: { userId: session.id } },
    select: { id: true },
  });
  let npiRegistry: NpiResult | null = null;
  if (npiNumber) {
    npiRegistry = await Promise.race([
      verifyNpi(npiNumber),
      new Promise<NpiResult>((resolve) => setTimeout(() => resolve({ valid: false, error: 'NPI registry timed out' }), 6000)),
    ]);
  }
  const screen = await screenProviderWithAi({
    role: 'doctor',
    licenseNumber,
    documents: uploadedSlots,
    state,
    city,
    npiNumber,
    duplicateLicense: Boolean(duplicate),
  });
  if (npiRegistry) {
    screen.checks.push({
      id: 'npi_registry',
      label: 'CMS NPPES registry',
      status: npiRegistry.valid ? 'pass' : 'warn',
      detail: npiRegistry.valid
        ? `Registered${npiRegistry.name ? ` as ${npiRegistry.name}` : ''}${npiRegistry.taxonomy ? ` — ${npiRegistry.taxonomy}` : ''}`
        : npiRegistry.error || 'Not found in the CMS registry',
    });
    if (!npiRegistry.valid) {
      screen.reasons.push(npiRegistry.error || 'NPI not found in the CMS registry')
      // An unverifiable NPI must never auto-approve: route it to a human.
      if (screen.verdict === 'strong_match') screen.verdict = 'manual_review'
    }
  }

  const payload = {
    userId: session.id,
    specialization,
    licenseNumber,
    city,
    bio,
    experience,
    consultationFee,
    videoCallEnabled: !!body.videoCallEnabled,
    verificationStatus: 'pending',
    verified: false,
    rejectionReason: null,
    submittedAt: new Date().toISOString(),
    degreeType,
    medicalCouncil,
    state,
    npiNumber,
    documents: JSON.stringify(docCheck.documents.map(({ id, slot, name, type, size }) => ({ id, slot, name, type, size }))),
    aiReview: serializeScreen(screen),
    aiVerdict: screen.verdict,
    aiReviewAt: new Date(),
    rating: 4.5,
    reviewCount: 0,
  }

  const existing = await db.doctorProfile.findFirst({ where: { userId: session.id } })
  const profile = existing
    ? await db.doctorProfile.update({ where: { id: existing.id }, data: payload })
    : await db.doctorProfile.create({ data: payload })

  return jsonOk({
    id: profile.id,
    userId: profile.userId,
    specialization: profile.specialization,
    licenseNumber: profile.licenseNumber,
    experience: profile.experience,
    consultationFee: displayFee(profile.consultationFee),
    city: profile.city,
    bio: profile.bio,
    videoCallEnabled: profile.videoCallEnabled,
    verified: profile.verified,
    verificationStatus: profile.verificationStatus,
    rejectionReason: profile.rejectionReason,
    degreeType: profile.degreeType,
    medicalCouncil: profile.medicalCouncil,
    state: profile.state,
    npiNumber: profile.npiNumber,
    documents: parseJsonCol(profile.documents, []),
    aiVerdict: profile.aiVerdict,
    aiReview: parseJsonCol(profile.aiReview, null),
  })
}

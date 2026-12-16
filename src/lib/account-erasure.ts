import { db } from '@/lib/db';
import { deleteMedicalDocument, listUserDocuments } from '@/lib/storage';

export const STRIPE_ERASURE_NOTE =
  'Stripe customer records may be retained for billing compliance; cancel active subscriptions in Stripe before erasure or use Stripe customer deletion per finance policy.';

/**
 * Deletes user-scoped rows that lack full cascade and purges encrypted storage blobs.
 * Returns storage purge warnings (non-fatal) for ops follow-up.
 */
export async function eraseUserScopedData(userId: string): Promise<{
  stripeNote: string;
  storageWarnings: string[];
}> {
  const storageWarnings: string[] = [];

  const docs = await db.medicalDocument.findMany({
    where: { OR: [{ userId }, { uploadedById: userId }] },
    select: { id: true, storagePath: true },
  });
  for (const doc of docs) {
    if (doc.storagePath) {
      const r = await deleteMedicalDocument(doc.storagePath);
      if (!r.success && r.error) storageWarnings.push(`doc ${doc.id}: ${r.error}`);
    }
  }
  if (docs.length) {
    await db.medicalDocument.deleteMany({
      where: { id: { in: docs.map(d => d.id) } },
    });
  }

  const { files: storagePaths, error: listErr } = await listUserDocuments(userId);
  if (listErr) storageWarnings.push(`storage list: ${listErr}`);
  for (const path of storagePaths) {
    const r = await deleteMedicalDocument(path);
    if (!r.success && r.error) storageWarnings.push(`path ${path}: ${r.error}`);
  }

  await db.pushSubscription.deleteMany({ where: { userId } });
  await db.complaint.deleteMany({ where: { userId } });
  await db.consultMessage.deleteMany({ where: { senderId: userId } });

  await db.videoCallParticipant.deleteMany({ where: { userId } });
  await db.videoCall.deleteMany({ where: { initiatedBy: userId } });

  return { stripeNote: STRIPE_ERASURE_NOTE, storageWarnings };
}

/**
 * Cancel active Stripe subscriptions for the erasing user (M9). Behind the
 * existing Stripe config: no STRIPE_SECRET_KEY or no customer id is a
 * no-op note, never a fabricated success. The Stripe customer record
 * itself is retained for billing/tax compliance (see STRIPE_ERASURE_NOTE);
 * subscriptions must not keep charging a deleted account.
 */
export async function cancelStripeSubscriptions(
  stripeCustomerId: string | null | undefined,
): Promise<{ cancelled: number; note: string; failed: boolean }> {
  if (!stripeCustomerId) {
    return { cancelled: 0, note: 'No Stripe customer on file.', failed: false };
  }
  const { getStripe, isStripeEnabled } = await import('@/lib/integrations');
  if (!isStripeEnabled()) {
    return {
      cancelled: 0,
      note: 'Stripe is not configured on this deployment; subscription cancellation skipped.',
      failed: false,
    };
  }
  try {
    const stripe = getStripe() as {
      subscriptions: {
        list: (p: { customer: string; status: string; limit: number }) => Promise<{
          data: { id: string }[];
        }>;
        cancel: (id: string) => Promise<unknown>;
      };
    } | null;
    if (!stripe) {
      return { cancelled: 0, note: 'Stripe client unavailable.', failed: true };
    }
    let cancelled = 0;
    for (const status of ['active', 'trialing', 'past_due', 'unpaid']) {
      const subs = await stripe.subscriptions.list({
        customer: stripeCustomerId,
        status,
        limit: 100,
      });
      for (const sub of subs.data) {
        await stripe.subscriptions.cancel(sub.id);
        cancelled++;
      }
    }
    return {
      cancelled,
      note: cancelled
        ? `Cancelled ${cancelled} Stripe subscription(s). ${STRIPE_ERASURE_NOTE}`
        : STRIPE_ERASURE_NOTE,
      failed: false,
    };
  } catch {
    return {
      cancelled: 0,
      note: 'Stripe subscription cancellation failed; erasure aborted before deletion so billing can be resolved.',
      failed: true,
    };
  }
}

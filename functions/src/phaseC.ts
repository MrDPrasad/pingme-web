import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import {
  BookingDoc,
  LocationDoc,
  ProviderDoc,
  computeProviderTier,
  isLiveLocationAllowed,
  shouldPublishLocationUpdate,
} from '@pingme/shared';
import { db, storage } from './firebase';
import {
  BASE_CALLABLE_OPTIONS,
  DEFAULT_REGION,
  getAppConfig,
  logSafe,
  requireAdmin,
  requireAuth,
  writeAuditLog,
} from './helpers';

export const providerUpdateLocation = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  if (ctx.role !== 'provider') {
    throw new HttpsError('permission-denied', 'Provider account required.');
  }

  const { bookingId, lat, lng } = (request.data ?? {}) as {
    bookingId: string;
    lat: number;
    lng: number;
  };

  if (!bookingId || typeof lat !== 'number' || typeof lng !== 'number') {
    throw new HttpsError('invalid-argument', 'bookingId, lat, and lng are required.');
  }

  const [config, bSnap, locSnap] = await Promise.all([
    getAppConfig(),
    db.doc(`bookings/${bookingId}`).get(),
    db.doc(`locations/${ctx.uid}`).get(),
  ]);

  if (!bSnap.exists) throw new HttpsError('not-found', 'Booking not found.');
  const booking = bSnap.data() as BookingDoc;
  if (booking.providerId !== ctx.uid) {
    throw new HttpsError('permission-denied', 'Not assigned to this booking.');
  }
  if (!isLiveLocationAllowed(booking.status)) {
    throw new HttpsError('failed-precondition', 'Location sharing is only active during en_route or in_progress.');
  }

  const nowIso = new Date().toISOString();
  const last = locSnap.exists ? (locSnap.data() as LocationDoc) : null;
  const shouldWrite = shouldPublishLocationUpdate(
    last ? { lat: last.lat, lng: last.lng, at: last.at } : null,
    { lat, lng, at: nowIso },
    config.matching.locationThrottleSeconds,
    config.matching.locationMinMoveM
  );

  if (!shouldWrite) {
    return { ok: true, throttled: true };
  }

  await db.doc(`locations/${ctx.uid}`).set({
    providerId: ctx.uid,
    bookingId,
    lat,
    lng,
    at: nowIso,
  });

  return { ok: true, throttled: false };
});

export const reliabilityAndTierGrade = onSchedule(
  {
    schedule: 'every day 02:00',
    timeZone: 'Asia/Kolkata',
    region: DEFAULT_REGION,
    timeoutSeconds: 180,
    retryCount: 2,
  },
  async () => {
    const snap = await db.collection('providers').where('status', '==', 'approved').get();
    const batch = db.batch();
    let updated = 0;

    for (const doc of snap.docs) {
      const p = doc.data() as ProviderDoc;
      if (p.tierOverrideReason) continue; // Respect manual admin tier override
      const nextTier = computeProviderTier(p.reliability, p.rating);
      if (nextTier !== p.tier) {
        batch.update(doc.ref, { tier: nextTier, updatedAt: new Date().toISOString() });
        updated += 1;
      }
    }

    if (updated > 0) await batch.commit();
    logSafe('reliability_tier_grade', { checked: snap.size, updated });
  }
);

export const adminGeneratePayoutBatch = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'finance']);
  const snap = await db
    .collection('bookings')
    .where('status', 'in', ['completed', 'rated'])
    .limit(200)
    .get();

  const byProvider = new Map<string, { providerId: string; bookingIds: string[]; totalPayoutPaise: number }>();
  for (const doc of snap.docs) {
    const b = doc.data() as BookingDoc;
    if (!b.providerId) continue;
    const entry = byProvider.get(b.providerId) ?? {
      providerId: b.providerId,
      bookingIds: [],
      totalPayoutPaise: 0,
    };
    entry.bookingIds.push(b.id);
    entry.totalPayoutPaise += b.providerPayoutPaise ?? b.totalPaise;
    byProvider.set(b.providerId, entry);
  }

  const nowIso = new Date().toISOString();
  const batchId = `PAYOUT_${nowIso.slice(0, 10)}_${Date.now().toString(36).toUpperCase()}`;
  const items: Array<{ providerId: string; providerName: string; bookingCount: number; amountPaise: number; held: boolean }> = [];

  const fbBatch = db.batch();
  for (const entry of byProvider.values()) {
    const pSnap = await db.doc(`providers/${entry.providerId}`).get();
    const prov = pSnap.data() as ProviderDoc | undefined;
    const held = Boolean(prov?.payoutHold);
    items.push({
      providerId: entry.providerId,
      providerName: prov?.name || prov?.firstName || entry.providerId,
      bookingCount: entry.bookingIds.length,
      amountPaise: entry.totalPayoutPaise,
      held,
    });
    if (!held) {
      for (const bId of entry.bookingIds) {
        fbBatch.update(db.doc(`bookings/${bId}`), { status: 'settled', payoutBatchId: batchId, updatedAt: nowIso });
      }
    }
  }

  const batchDoc = { id: batchId, items, createdAt: nowIso, createdBy: ctx.uid };
  fbBatch.set(db.doc(`payoutBatches/${batchId}`), batchDoc);
  await fbBatch.commit();

  await writeAuditLog({
    actor: ctx.uid,
    actorRole: ctx.role,
    action: 'payout_batch_generated',
    entity: 'payoutBatches',
    entityId: batchId,
    after: { providerCount: items.length },
    ip: ctx.ip,
  });

  return batchDoc;
});

export const adminReconcileSettlement = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'finance']);
  const { rows } = (request.data ?? {}) as {
    rows: Array<{ orderId: string; paymentId: string; amountPaise: number; settledAt?: string }>;
  };

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new HttpsError('invalid-argument', 'Provide settlement rows to reconcile.');
  }

  const matched: Array<{ orderId: string; bookingId: string; amountPaise: number }> = [];
  const mismatches: Array<{ orderId: string; reason: string; expectedPaise?: number; actualPaise: number }> = [];

  for (const row of rows.slice(0, 500)) {
    const snap = await db.collection('payments').where('razorpayOrderId', '==', row.orderId).limit(1).get();
    if (snap.empty) {
      mismatches.push({ orderId: row.orderId, reason: 'Order not found in payments', actualPaise: row.amountPaise });
      continue;
    }
    const pay = snap.docs[0].data() as { bookingId: string; amountPaise: number };
    if (pay.amountPaise !== row.amountPaise) {
      mismatches.push({
        orderId: row.orderId,
        reason: 'Amount mismatch',
        expectedPaise: pay.amountPaise,
        actualPaise: row.amountPaise,
      });
    } else {
      matched.push({ orderId: row.orderId, bookingId: pay.bookingId, amountPaise: row.amountPaise });
    }
  }

  await writeAuditLog({
    actor: ctx.uid,
    actorRole: ctx.role,
    action: 'settlement_reconciled',
    entity: 'payments',
    entityId: 'reconciliation',
    after: { matched: matched.length, mismatches: mismatches.length },
    ip: ctx.ip,
  });

  return { matched, mismatches };
});

export const adminCreateRouteLinkedAccount = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'finance']);
  const config = await getAppConfig();
  if (!config.featureFlags.routePayoutsEnabled) {
    throw new HttpsError('failed-precondition', 'Razorpay Route is disabled via feature flag.');
  }

  const { providerId } = (request.data ?? {}) as { providerId: string };
  if (!providerId) throw new HttpsError('invalid-argument', 'providerId is required.');

  const pSnap = await db.doc(`providers/${providerId}`).get();
  if (!pSnap.exists || pSnap.data()?.status !== 'approved') {
    throw new HttpsError('failed-precondition', 'Provider must be KYC-approved for Razorpay Route.');
  }

  // TODO(credential): Call Razorpay Route POST /v2/accounts with RAZORPAY_KEY_ID/SECRET when Route is activated.
  const linkedAccountId = `acc_route_sim_${providerId.slice(0, 8)}`;
  await pSnap.ref.update({ razorpayLinkedAccountId: linkedAccountId, updatedAt: new Date().toISOString() });
  await writeAuditLog({
    actor: ctx.uid,
    actorRole: ctx.role,
    action: 'route_linked_account_created',
    entity: 'providers',
    entityId: providerId,
    after: { linkedAccountId },
    ip: ctx.ip,
  });

  return { ok: true, linkedAccountId };
});

export const providerUploadDeliverable = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  if (ctx.role !== 'provider') throw new HttpsError('permission-denied', 'Provider role required.');

  const config = await getAppConfig();
  if (!config.featureFlags.videoDeliverablesEnabled) {
    throw new HttpsError('failed-precondition', 'Video deliverables are disabled via feature flag.');
  }

  const { bookingId, contentType } = (request.data ?? {}) as { bookingId: string; contentType: string };
  if (!bookingId) throw new HttpsError('invalid-argument', 'bookingId required.');

  const bSnap = await db.doc(`bookings/${bookingId}`).get();
  if (!bSnap.exists || bSnap.data()?.providerId !== ctx.uid) {
    throw new HttpsError('permission-denied', 'Not assigned to this booking.');
  }

  const storagePath = `deliverables/${bookingId}/video_${Date.now()}.mp4`;
  let uploadUrl = '';
  try {
    const [signed] = await storage.bucket().file(storagePath).getSignedUrl({
      version: 'v4',
      action: 'write',
      expires: Date.now() + 15 * 60 * 1000,
      contentType: contentType || 'video/mp4',
    });
    uploadUrl = signed;
  } catch {
    if (process.env.FUNCTIONS_EMULATOR !== 'true') {
      throw new HttpsError('internal', 'Unable to generate deliverable upload URL.');
    }
    uploadUrl = `http://127.0.0.1:9199/v0/b/pingme-dev.appspot.com/o?name=${encodeURIComponent(storagePath)}`;
  }

  await bSnap.ref.update({ deliverableStoragePath: storagePath, updatedAt: new Date().toISOString() });
  return { storagePath, uploadUrl };
});

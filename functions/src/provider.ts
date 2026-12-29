import { onCall, HttpsError } from 'firebase-functions/v2/https';
import {
  BookingDoc,
  OfferDoc,
  ProviderDoc,
  assertBookingTransition,
  providerAvailabilitySchema,
  providerRespondToOfferSchema,
  providerSaveProfileSchema,
  providerUpdateStatusSchema,
  uploadProviderDocumentSchema,
} from '@pingme/shared';
import { db, storage } from './firebase';
import {
  BASE_CALLABLE_OPTIONS,
  createInAppNotification,
  getAppConfig,
  requireAuth,
  writeAuditLog,
} from './helpers';
import { dispatchNextOfferForBooking } from './matching';

function requireProviderAuth(request: Parameters<typeof requireAuth>[0]) {
  const ctx = requireAuth(request);
  if (ctx.role !== 'provider') {
    throw new HttpsError('permission-denied', 'Provider account required.');
  }
  return ctx;
}

export const providerSaveProfile = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireProviderAuth(request);
  const parsed = providerSaveProfileSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid profile.');
  }

  const config = await getAppConfig();
  if (!config.featureFlags.providerOnboardingEnabled) {
    throw new HttpsError('unavailable', 'Provider onboarding is currently paused.');
  }

  const ref = db.doc(`providers/${ctx.uid}`);
  const snap = await ref.get();
  const existing = snap.data() as ProviderDoc | undefined;
  const nowIso = new Date().toISOString();
  const firstName = parsed.data.name.trim().split(/\s+/)[0] || 'Pro';

  await ref.set(
    {
      name: parsed.data.name.trim(),
      firstName,
      categories: parsed.data.categories,
      zones: parsed.data.zones,
      ...(parsed.data.customRadiusM ? { customRadiusM: parsed.data.customRadiusM } : {}),
      ...(parsed.data.center ? { center: parsed.data.center } : {}),
      agreementVersion: parsed.data.agreementVersion,
      agreementAcceptedAt: nowIso,
      status: existing?.status === 'approved' ? 'approved' : 'pending_kyc',
      updatedAt: nowIso,
    },
    { merge: true }
  );

  await writeAuditLog({
    actor: ctx.uid,
    actorRole: 'provider',
    action: 'provider_onboarding_saved',
    entity: 'providers',
    entityId: ctx.uid,
    after: { categories: parsed.data.categories, zones: parsed.data.zones },
    ip: ctx.ip,
  });

  return { ok: true, status: existing?.status === 'approved' ? 'approved' : 'pending_kyc' };
});

export const uploadProviderDocument = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireProviderAuth(request);
  const parsed = uploadProviderDocumentSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid document upload request.');
  }

  const ext = parsed.data.contentType === 'application/pdf' ? 'pdf' : parsed.data.contentType.split('/')[1];
  const docRef = db.collection(`providers/${ctx.uid}/documents`).doc();
  const storagePath = `kyc/${ctx.uid}/${parsed.data.type}_${docRef.id}.${ext}`;
  const nowIso = new Date().toISOString();

  let uploadUrl = '';
  try {
    const [signed] = await storage.bucket().file(storagePath).getSignedUrl({
      version: 'v4',
      action: 'write',
      expires: Date.now() + 10 * 60 * 1000,
      contentType: parsed.data.contentType,
    });
    uploadUrl = signed;
  } catch {
    if (process.env.FUNCTIONS_EMULATOR !== 'true') {
      throw new HttpsError('internal', 'Unable to generate KYC upload URL.');
    }
    uploadUrl = `http://127.0.0.1:9199/v0/b/pingme-dev.appspot.com/o?name=${encodeURIComponent(storagePath)}`;
  }

  await docRef.set({
    id: docRef.id,
    type: parsed.data.type,
    storagePath,
    status: 'pending',
    uploadedAt: nowIso,
  });

  return { docId: docRef.id, storagePath, uploadUrl };
});

export const providerRegisterFcmToken = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireProviderAuth(request);
  const { token, notificationsGranted } = (request.data ?? {}) as { token?: string; notificationsGranted?: boolean };
  await db.doc(`providers/${ctx.uid}`).set(
    {
      ...(token ? { fcmToken: token } : {}),
      notificationsGranted: Boolean(notificationsGranted),
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
  return { ok: true };
});

export const providerToggleOnline = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireProviderAuth(request);
  const { online, notificationsGranted } = (request.data ?? {}) as {
    online: boolean;
    notificationsGranted?: boolean;
  };

  const ref = db.doc(`providers/${ctx.uid}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Provider profile not found.');

  const prov = snap.data() as ProviderDoc & { notificationsGranted?: boolean };
  if (online) {
    if (prov.status !== 'approved') {
      throw new HttpsError('failed-precondition', 'Your KYC must be approved before going online.');
    }
    if (!notificationsGranted && !prov.notificationsGranted) {
      throw new HttpsError(
        'failed-precondition',
        'Enable notifications first so you never miss an incoming job ring.'
      );
    }
  }

  await ref.update({
    onlineFlag: Boolean(online),
    ...(notificationsGranted !== undefined ? { notificationsGranted: Boolean(notificationsGranted) } : {}),
    updatedAt: new Date().toISOString(),
  });

  return { ok: true, onlineFlag: Boolean(online) };
});

export const providerSaveAvailability = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireProviderAuth(request);
  const parsed = providerAvailabilitySchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid weekly availability.');
  }

  const batch = db.batch();
  for (const day of parsed.data.days) {
    const ref = db.doc(`providers/${ctx.uid}/availability/${day.weekday}`);
    batch.set(ref, day);
  }
  await batch.commit();
  return { ok: true };
});

export const providerRespondToOffer = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireProviderAuth(request);
  const parsed = providerRespondToOfferSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid offer response.');
  }

  const config = await getAppConfig();
  const offerRef = db.doc(`offers/${parsed.data.offerId}`);
  const nowIso = new Date().toISOString();

  const txResult = await db.runTransaction(async (tx) => {
    const offerSnap = await tx.get(offerRef);
    if (!offerSnap.exists) throw new HttpsError('not-found', 'Offer not found.');

    const offer = offerSnap.data() as OfferDoc;
    if (offer.providerId !== ctx.uid) {
      throw new HttpsError('permission-denied', 'This offer is not assigned to you.');
    }
    if (offer.result !== 'pending') {
      throw new HttpsError('failed-precondition', `Offer already ${offer.result}.`);
    }
    if (new Date(offer.expiresAt).getTime() < Date.now()) {
      tx.update(offerRef, { result: 'expired', respondedAt: nowIso });
      throw new HttpsError('deadline-exceeded', 'This offer has expired.');
    }

    const bookingRef = db.doc(`bookings/${offer.bookingId}`);
    const bookingSnap = await tx.get(bookingRef);
    if (!bookingSnap.exists) throw new HttpsError('not-found', 'Booking not found.');
    const booking = bookingSnap.data() as BookingDoc;

    if (parsed.data.decision === 'decline') {
      tx.update(offerRef, { result: 'declined', respondedAt: nowIso });
      return { accepted: false, booking };
    }

    if (booking.status !== 'matching' || booking.providerId) {
      tx.update(offerRef, { result: 'expired', respondedAt: nowIso });
      throw new HttpsError('failed-precondition', 'This booking has already been matched.');
    }

    assertBookingTransition(booking.status, 'confirmed', 'provider');

    const provSnap = await tx.get(db.doc(`providers/${ctx.uid}`));
    const prov = provSnap.data() as ProviderDoc;

    tx.update(offerRef, { result: 'accepted', respondedAt: nowIso });
    tx.update(bookingRef, {
      status: 'confirmed',
      providerId: ctx.uid,
      providerSummary: {
        uid: ctx.uid,
        firstName: prov.firstName || prov.name.split(' ')[0] || 'Pro',
        rating: prov.rating ?? 0,
        ...(prov.photoUrl ? { photoUrl: prov.photoUrl } : {}),
      },
      updatedAt: nowIso,
    });

    return { accepted: true, booking };
  });

  if (!txResult.accepted) {
    // Immediately offer to the next ranked provider
    await dispatchNextOfferForBooking(txResult.booking, config);
    return { ok: true, accepted: false };
  }

  await createInAppNotification(txResult.booking.customerId, {
    title: 'Provider confirmed',
    body: `A verified provider accepted your ${txResult.booking.serviceName} booking (${txResult.booking.id}).`,
    type: 'booking',
    link: `/bookings/${txResult.booking.id}`,
  });

  return { ok: true, accepted: true, bookingId: txResult.booking.id };
});

export const providerUploadJobPhoto = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireProviderAuth(request);
  const { bookingId, stage, contentType } = (request.data ?? {}) as {
    bookingId: string;
    stage: 'before' | 'after';
    contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  };

  if (!bookingId || !['before', 'after'].includes(stage)) {
    throw new HttpsError('invalid-argument', 'bookingId and stage (before|after) are required.');
  }

  const bSnap = await db.doc(`bookings/${bookingId}`).get();
  if (!bSnap.exists) throw new HttpsError('not-found', 'Booking not found.');
  const booking = bSnap.data() as BookingDoc;
  if (booking.providerId !== ctx.uid) {
    throw new HttpsError('permission-denied', 'You are not assigned to this booking.');
  }

  const ext = (contentType ?? 'image/jpeg').split('/')[1] || 'jpg';
  const storagePath = `job-photos/${bookingId}/${stage}_${Date.now()}.${ext}`;
  let uploadUrl = '';
  try {
    const [signed] = await storage.bucket().file(storagePath).getSignedUrl({
      version: 'v4',
      action: 'write',
      expires: Date.now() + 10 * 60 * 1000,
      contentType: contentType ?? 'image/jpeg',
    });
    uploadUrl = signed;
  } catch {
    if (process.env.FUNCTIONS_EMULATOR !== 'true') {
      throw new HttpsError('internal', 'Unable to generate job photo upload URL.');
    }
    uploadUrl = `http://127.0.0.1:9199/v0/b/pingme-dev.appspot.com/o?name=${encodeURIComponent(storagePath)}`;
  }

  return { storagePath, uploadUrl };
});

export const providerUpdateStatus = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireProviderAuth(request);
  const parsed = providerUpdateStatusSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid status update.');
  }

  const bookingRef = db.doc(`bookings/${parsed.data.bookingId}`);
  const snap = await bookingRef.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Booking not found.');
  const booking = snap.data() as BookingDoc;

  if (booking.providerId !== ctx.uid) {
    throw new HttpsError('permission-denied', 'You are not assigned to this booking.');
  }

  assertBookingTransition(booking.status, parsed.data.nextStatus, 'provider');

  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = {
    status: parsed.data.nextStatus,
    updatedAt: nowIso,
  };
  if (parsed.data.beforePhotoPaths) patch.beforePhotoPaths = parsed.data.beforePhotoPaths;
  if (parsed.data.afterPhotoPaths) patch.afterPhotoPaths = parsed.data.afterPhotoPaths;

  await bookingRef.update(patch);

  if (parsed.data.nextStatus === 'completed') {
    const provRef = db.doc(`providers/${ctx.uid}`);
    const provSnap = await provRef.get();
    const completedCount = (provSnap.data()?.reliability?.completedCount as number) ?? 0;
    await provRef.update({
      'reliability.completedCount': completedCount + 1,
      updatedAt: nowIso,
    });
  }

  return { ok: true, status: parsed.data.nextStatus };
});

import { onCall, HttpsError } from 'firebase-functions/v2/https';
import {
  AddressDoc,
  BookingDoc,
  CouponDoc,
  PriceRuleDoc,
  ServiceDoc,
  ZoneDoc,
  addWorkingDaysIso,
  assertBookingTransition,
  calculateRefundEligibility,
  checkAvailabilitySchema,
  computeCommission,
  computeQuote,
  createBookingSchema,
  createTicketSchema,
  evaluateCoupon,
  filterOffPlatformContent,
  parseSlotStartIso,
  quoteBookingSchema,
  replyTicketSchema,
  requestCancellationSchema,
  rescheduleBookingSchema,
  saveAddressSchema,
  sendChatMessageSchema,
  submitRatingSchema,
  validateCouponSchema,
  CommissionRuleDoc,
} from '@pingme/shared';
import { db } from './firebase';
import {
  BASE_CALLABLE_OPTIONS,
  createInAppNotification,
  getAppConfig,
  requireAuth,
  writeAuditLog,
} from './helpers';
import { geocodeWithCache } from './integrations/maps';
import { issueRazorpayRefund } from './integrations/razorpay';

async function loadQuoteData(serviceId: string, addonIds: string[], zoneId: string) {
  const [serviceSnap, zoneSnap, rulesSnap] = await Promise.all([
    db.doc(`services/${serviceId}`).get(),
    db.doc(`zones/${zoneId}`).get(),
    db.collection('priceRules').where('status', '==', 'published').get(),
  ]);

  if (!serviceSnap.exists) throw new HttpsError('not-found', 'Service not found.');
  const service = serviceSnap.data() as ServiceDoc;
  if (!service.published || service.archived) {
    throw new HttpsError('failed-precondition', 'This service is not currently available.');
  }

  if (!zoneSnap.exists) throw new HttpsError('not-found', 'Zone not found.');
  const zone = zoneSnap.data() as ZoneDoc;
  if (!zone.active || !zone.activeCategories.includes(service.category)) {
    throw new HttpsError('failed-precondition', 'This service is not available in your selected zone.');
  }
  if (service.zones.length > 0 && !service.zones.includes(zoneId)) {
    throw new HttpsError('failed-precondition', 'This service is not available in your selected zone.');
  }

  const addonSnaps = await Promise.all(
    addonIds.filter((id) => id !== serviceId).map((id) => db.doc(`services/${id}`).get())
  );
  const addons = addonSnaps
    .filter((s) => s.exists)
    .map((s) => s.data() as ServiceDoc)
    .filter((a) => a.published && !a.archived);

  const priceRules = rulesSnap.docs.map((d) => d.data() as PriceRuleDoc);

  return { service, zone, addons, priceRules };
}

async function resolveCoupon(code: string | undefined, serviceId: string, subtotalPaise: number, customerId: string) {
  if (!code) return undefined;
  const normalized = code.trim().toUpperCase();
  const snap = await db.collection('coupons').where('code', '==', normalized).limit(1).get();
  const coupon = snap.empty ? undefined : ({ id: snap.docs[0].id, ...snap.docs[0].data() } as CouponDoc);

  let userRedemptions = 0;
  if (coupon) {
    const redSnap = await db
      .collection('couponRedemptions')
      .where('couponId', '==', coupon.id)
      .where('customerId', '==', customerId)
      .get();
    userRedemptions = redSnap.size;
  }

  return evaluateCoupon({
    coupon,
    code: normalized,
    serviceId,
    subtotalPaise,
    userRedemptionCount: userRedemptions,
    nowIso: new Date().toISOString(),
  });
}

export const quoteBooking = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const parsed = quoteBookingSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid quote request.');
  }

  const { service, addons, priceRules } = await loadQuoteData(
    parsed.data.serviceId,
    parsed.data.addonIds,
    parsed.data.zoneId
  );

  const slotStartIso = parseSlotStartIso(parsed.data.date, parsed.data.slot);
  const baseQuote = computeQuote({
    service,
    addons,
    qty: parsed.data.qty,
    priceRules,
    targetIso: slotStartIso,
  });

  if (!parsed.data.couponCode) {
    return baseQuote;
  }

  const uid = request.auth?.uid ?? 'anonymous';
  const couponResult = await resolveCoupon(
    parsed.data.couponCode,
    service.id,
    baseQuote.subtotalPaise,
    uid
  );

  if (!couponResult?.ok) {
    return { ...baseQuote, couponError: couponResult?.message ?? 'Invalid coupon.' };
  }

  return computeQuote({
    service,
    addons,
    qty: parsed.data.qty,
    priceRules,
    targetIso: slotStartIso,
    discountPaise: couponResult.discountPaise,
    appliedCouponCode: couponResult.code,
  });
});

export const checkAvailability = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const parsed = checkAvailabilitySchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid availability request.');
  }

  const config = await getAppConfig();
  const existing = await db
    .collection('bookings')
    .where('zoneId', '==', parsed.data.zoneId)
    .where('status', 'in', ['pending_payment', 'matching', 'confirmed', 'en_route', 'arrived', 'in_progress'])
    .where('date', '==', parsed.data.date)
    .get();

  const countBySlot: Record<string, number> = {};
  for (const doc of existing.docs) {
    const slot = doc.data().slot as string;
    countBySlot[slot] = (countBySlot[slot] ?? 0) + 1;
  }

  const providersSnap = await db
    .collection('providers')
    .where('status', '==', 'approved')
    .where('zones', 'array-contains', parsed.data.zoneId)
    .get();

  const capacity = Math.max(1, providersSnap.size);
  const slots = config.slots.map((slot) => ({
    slot,
    available: (countBySlot[slot] ?? 0) < capacity * 3,
    bookedCount: countBySlot[slot] ?? 0,
  }));

  return { date: parsed.data.date, slots };
});

export const validateCoupon = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  const parsed = validateCouponSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid coupon input.');
  }

  const res = await resolveCoupon(parsed.data.code, parsed.data.serviceId, parsed.data.subtotalPaise, ctx.uid);
  if (!res) return { ok: false, reasonCode: 'EMPTY', message: 'Enter a coupon code.' };
  return res;
});

export const createBooking = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  const parsed = createBookingSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid booking data.');
  }

  const config = await getAppConfig();
  if (config.featureFlags.maintenanceMode || !config.featureFlags.bookingEnabled) {
    throw new HttpsError('unavailable', 'Bookings are temporarily paused.');
  }

  const custSnap = await db.doc(`customers/${ctx.uid}`).get();
  if (custSnap.data()?.blocked) {
    throw new HttpsError('permission-denied', 'Your account is currently blocked from creating bookings.');
  }

  if (parsed.data.notes) {
    if (parsed.data.notes.length > config.maxNotesLength) {
      throw new HttpsError('invalid-argument', `Notes cannot exceed ${config.maxNotesLength} characters.`);
    }
    const filter = filterOffPlatformContent(parsed.data.notes);
    if (!filter.allowed) {
      throw new HttpsError('invalid-argument', 'Please remove phone numbers, emails, or links from notes.');
    }
  }

  const addrSnap = await db.doc(`customers/${ctx.uid}/addresses/${parsed.data.addressId}`).get();
  if (!addrSnap.exists) {
    throw new HttpsError('not-found', 'Selected address not found.');
  }
  const addr = addrSnap.data() as AddressDoc;

  let forProfile: BookingDoc['forProfile'] | undefined;
  if (parsed.data.forProfileId) {
    const profSnap = await db.doc(`customers/${ctx.uid}/profiles/${parsed.data.forProfileId}`).get();
    if (profSnap.exists) {
      const p = profSnap.data() as { id: string; name: string; relation: string };
      forProfile = { id: p.id, name: p.name, relation: p.relation };
    }
  }

  const { service, addons, priceRules } = await loadQuoteData(
    parsed.data.serviceId,
    parsed.data.addonIds,
    addr.zoneId
  );

  const slotStartIso = parseSlotStartIso(parsed.data.date, parsed.data.slot);
  const baseQuote = computeQuote({
    service,
    addons,
    qty: parsed.data.qty,
    priceRules,
    targetIso: slotStartIso,
  });

  // Resolve internal commission rule version snapshot (never returned to customer)
  const commSnap = await db.collection('commissionRules').where('status', '==', 'published').get();
  const commRules = commSnap.docs.map((d) => ({ id: d.id, ...d.data() } as CommissionRuleDoc));
  const matchedComm =
    commRules.find((r) => r.serviceId === service.id) ??
    commRules.find((r) => r.categoryId === service.category) ??
    commRules.find((r) => !r.serviceId && !r.categoryId);

  const bookingId = `PM${Date.now().toString(36).toUpperCase()}`;
  const bookingRef = db.doc(`bookings/${bookingId}`);
  const nowIso = new Date().toISOString();

  const booking = await db.runTransaction(async (tx) => {
    let appliedCode: string | undefined;
    let discountPaise = 0;

    if (parsed.data.couponCode) {
      const normCode = parsed.data.couponCode.trim().toUpperCase();
      const couponQuery = await tx.get(db.collection('coupons').where('code', '==', normCode).limit(1));
      if (couponQuery.empty) {
        throw new HttpsError('not-found', 'Coupon code not recognised.');
      }
      const couponDocRef = couponQuery.docs[0].ref;
      const coupon = { id: couponQuery.docs[0].id, ...couponQuery.docs[0].data() } as CouponDoc;

      const redQuery = await tx.get(
        db
          .collection('couponRedemptions')
          .where('couponId', '==', coupon.id)
          .where('customerId', '==', ctx.uid)
      );

      const evalRes = evaluateCoupon({
        coupon,
        code: normCode,
        serviceId: service.id,
        subtotalPaise: baseQuote.subtotalPaise,
        userRedemptionCount: redQuery.size,
        nowIso,
      });

      if (!evalRes.ok) {
        throw new HttpsError('failed-precondition', evalRes.message);
      }

      discountPaise = evalRes.discountPaise;
      appliedCode = evalRes.code;

      tx.update(couponDocRef, {
        usesLeft: coupon.usesLeft - 1,
        monthlySpentPaise: coupon.monthlySpentPaise + discountPaise,
        updatedAt: nowIso,
      });
      const redRef = db.collection('couponRedemptions').doc();
      tx.set(redRef, {
        id: redRef.id,
        couponId: coupon.id,
        code: coupon.code,
        customerId: ctx.uid,
        bookingId,
        amountPaise: discountPaise,
        at: nowIso,
      });
    }

    const finalQuote = computeQuote({
      service,
      addons,
      qty: parsed.data.qty,
      priceRules,
      targetIso: slotStartIso,
      discountPaise,
      appliedCouponCode: appliedCode,
    });

    const commission = matchedComm
      ? computeCommission(matchedComm, finalQuote.subtotalPaise + finalQuote.surchargesPaise, parsed.data.qty)
      : undefined;

    const docData: BookingDoc = {
      id: bookingId,
      customerId: ctx.uid,
      serviceId: service.id,
      serviceName: service.name,
      category: service.category,
      zoneId: addr.zoneId,
      versionRef: service.version,
      qty: parsed.data.qty,
      addonIds: parsed.data.addonIds,
      ...(forProfile ? { forProfile } : {}),
      ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
      lines: finalQuote.lines,
      quote: finalQuote,
      totalPaise: finalQuote.totalPaise,
      discountPaise: finalQuote.discountPaise,
      ...(appliedCode ? { couponCode: appliedCode } : {}),
      status: 'pending_payment',
      date: parsed.data.date,
      slot: parsed.data.slot,
      slotStartIso,
      addressSnapshot: {
        id: addr.id,
        label: addr.label,
        text: addr.text,
        landmark: addr.landmark,
        placeId: addr.placeId,
        lat: addr.lat,
        lng: addr.lng,
        zoneId: addr.zoneId,
      },
      ...(commission
        ? {
            commissionRuleVersion: commission.ruleVersion,
            commissionPaise: commission.commissionPaise,
            providerPayoutPaise: commission.providerPayoutPaise,
          }
        : {}),
      rescheduleCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    tx.set(bookingRef, docData);
    return docData;
  });

  // Never leak commission or provider payout back to customer client
  const { commissionPaise: _c, providerPayoutPaise: _p, commissionRuleVersion: _v, ...customerView } = booking;
  void _c;
  void _p;
  void _v;
  return customerView;
});

export const requestCancellation = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  const parsed = requestCancellationSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid cancellation request.');
  }

  const config = await getAppConfig();
  const bookingRef = db.doc(`bookings/${parsed.data.bookingId}`);
  const snap = await bookingRef.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Booking not found.');

  const booking = snap.data() as BookingDoc;
  if (booking.customerId !== ctx.uid) {
    throw new HttpsError('permission-denied', 'You can only cancel your own bookings.');
  }

  assertBookingTransition(booking.status, 'cancelled', 'customer');

  const nowIso = new Date().toISOString();
  const isPaid = Boolean(booking.paymentId);
  const preview = calculateRefundEligibility(
    isPaid ? booking.totalPaise : 0,
    booking.slotStartIso,
    nowIso,
    config.cancellation.windows
  );

  const refundRoute =
    parsed.data.preferredRefundRoute === 'coupon' && config.cancellation.allowCouponRefundOption
      ? 'coupon'
      : 'razorpay';

  await bookingRef.update({
    status: 'cancelled',
    cancellation: {
      reason: parsed.data.reason,
      by: 'customer',
      refundPaise: preview.refundPaise,
      refundRoute,
      at: nowIso,
    },
    updatedAt: nowIso,
  });

  let refundId: string | undefined;
  if (isPaid && preview.refundPaise > 0) {
    const paySnap = await db.doc(`payments/${booking.paymentId}`).get();
    const razorpayPaymentId = paySnap.data()?.razorpayPaymentId as string | undefined;
    const refundRef = db.collection('refunds').doc();
    refundId = refundRef.id;

    let status: 'processing' | 'processed' | 'pending_approval' = 'pending_approval';
    let razorpayRefundId: string | undefined;

    if (refundRoute === 'razorpay' && razorpayPaymentId) {
      if (preview.refundPaise <= config.refunds.dualApprovalThresholdPaise) {
        const rzRefund = await issueRazorpayRefund({
          paymentId: razorpayPaymentId,
          amountPaise: preview.refundPaise,
          idempotencyKey: `cancel_${booking.id}`,
          notes: { bookingId: booking.id, reason: parsed.data.reason },
        });
        razorpayRefundId = rzRefund.id;
        status = rzRefund.status === 'processed' ? 'processed' : 'processing';
      }
    }

    await refundRef.set({
      id: refundId,
      bookingId: booking.id,
      paymentId: booking.paymentId,
      customerId: ctx.uid,
      amountPaise: preview.refundPaise,
      route: refundRoute,
      status,
      reason: parsed.data.reason,
      approvals: [],
      requiresSecondApproval: preview.refundPaise > config.refunds.dualApprovalThresholdPaise,
      ...(razorpayRefundId ? { razorpayRefundId } : {}),
      expectedCompletionDate: addWorkingDaysIso(nowIso, config.cancellation.standardRefundWorkingDays),
      requestedBy: ctx.uid,
      idempotencyKey: `cancel_${booking.id}`,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  await createInAppNotification(ctx.uid, {
    title: 'Booking cancelled',
    body: preview.refundPaise > 0
      ? `Booking ${booking.id} cancelled. Refund preview: ${preview.refundPercent}% (${refundRoute}).`
      : `Booking ${booking.id} has been cancelled.`,
    type: 'booking',
    link: `/bookings/${booking.id}`,
  });

  return { ok: true, refundPreview: preview, refundId };
});

export const rescheduleBooking = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  const parsed = rescheduleBookingSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid reschedule request.');
  }

  const config = await getAppConfig();
  const ref = db.doc(`bookings/${parsed.data.bookingId}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Booking not found.');

  const booking = snap.data() as BookingDoc;
  if (booking.customerId !== ctx.uid) throw new HttpsError('permission-denied', 'Not your booking.');
  if (!['matching', 'confirmed'].includes(booking.status)) {
    throw new HttpsError('failed-precondition', 'This booking can no longer be rescheduled.');
  }
  if (booking.rescheduleCount >= config.freeReschedules) {
    throw new HttpsError('failed-precondition', `Only ${config.freeReschedules} free reschedule is allowed.`);
  }

  const nowIso = new Date().toISOString();
  await ref.update({
    date: parsed.data.date,
    slot: parsed.data.slot,
    slotStartIso: parseSlotStartIso(parsed.data.date, parsed.data.slot),
    rescheduleCount: booking.rescheduleCount + 1,
    updatedAt: nowIso,
  });

  await writeAuditLog({
    actor: ctx.uid,
    actorRole: ctx.role,
    action: 'booking_rescheduled',
    entity: 'bookings',
    entityId: booking.id,
    before: { date: booking.date, slot: booking.slot },
    after: { date: parsed.data.date, slot: parsed.data.slot },
    ip: ctx.ip,
  });

  return { ok: true };
});

export const submitRating = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  const parsed = submitRatingSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid rating submission.');
  }

  const config = await getAppConfig();
  const ref = db.doc(`bookings/${parsed.data.bookingId}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Booking not found.');

  const booking = snap.data() as BookingDoc;
  if (booking.customerId !== ctx.uid) throw new HttpsError('permission-denied', 'Not your booking.');
  if (!['completed', 'rated'].includes(booking.status)) {
    throw new HttpsError('failed-precondition', 'Only completed bookings can be rated.');
  }

  const now = new Date();
  const nowIso = now.toISOString();

  if (booking.rating) {
    const hoursSince = (now.getTime() - new Date(booking.rating.submittedAt).getTime()) / 3600000;
    if (hoursSince > config.rating.editWindowHours) {
      throw new HttpsError('failed-precondition', `Ratings can only be edited for ${config.rating.editWindowHours} hours.`);
    }
  }

  await ref.update({
    status: 'rated',
    rating: {
      stars: parsed.data.stars,
      comment: parsed.data.comment ?? '',
      submittedAt: booking.rating?.submittedAt ?? nowIso,
      updatedAt: nowIso,
    },
    updatedAt: nowIso,
  });

  return { ok: true };
});

export const saveAddress = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  const parsed = saveAddressSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid address.');
  }

  const col = db.collection(`customers/${ctx.uid}/addresses`);
  const ref = parsed.data.id ? col.doc(parsed.data.id) : col.doc();
  const address: AddressDoc = {
    id: ref.id,
    label: parsed.data.label,
    text: parsed.data.text,
    landmark: parsed.data.landmark,
    placeId: parsed.data.placeId,
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    zoneId: parsed.data.zoneId,
    createdAt: new Date().toISOString(),
  };

  await ref.set(address, { merge: true });
  return address;
});

export const geocodeAddress = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  requireAuth(request);
  const config = await getAppConfig();
  if (!config.featureFlags.mapsEnabled) {
    return { disabled: true, result: null };
  }
  const input = request.data as { address?: string; lat?: number; lng?: number };
  const result = await geocodeWithCache(input);
  return { disabled: false, result };
});

export const sendChatMessage = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  const parsed = sendChatMessageSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Message cannot be empty.');
  }

  const config = await getAppConfig();
  const bookingSnap = await db.doc(`bookings/${parsed.data.bookingId}`).get();
  if (!bookingSnap.exists) throw new HttpsError('not-found', 'Booking not found.');

  const booking = bookingSnap.data() as BookingDoc;
  const isParticipant = booking.customerId === ctx.uid || booking.providerId === ctx.uid;
  const isStaff = ['super_admin', 'ops', 'support'].includes(ctx.role);
  if (!isParticipant && !isStaff) {
    throw new HttpsError('permission-denied', 'You cannot message on this booking.');
  }

  const filter = filterOffPlatformContent(parsed.data.text);
  if (!filter.allowed) {
    throw new HttpsError(
      'invalid-argument',
      'Sharing phone numbers, emails, or links is blocked to keep your booking protected.'
    );
  }

  const windowStart = new Date(Date.now() - config.chat.windowMinutes * 60 * 1000).toISOString();
  const recentSnap = await db
    .collection(`bookings/${booking.id}/messages`)
    .where('senderId', '==', ctx.uid)
    .where('at', '>=', windowStart)
    .get();

  if (recentSnap.size >= config.chat.maxMessagesPerWindow) {
    throw new HttpsError('resource-exhausted', 'Rate limit reached. Please wait a moment before sending more messages.');
  }

  const msgRef = db.collection(`bookings/${booking.id}/messages`).doc();
  const senderRole = booking.customerId === ctx.uid ? 'customer' : booking.providerId === ctx.uid ? 'provider' : 'admin';
  const msg = {
    id: msgRef.id,
    senderId: ctx.uid,
    senderRole,
    text: parsed.data.text,
    at: new Date().toISOString(),
  };

  await msgRef.set(msg);
  return msg;
});

export const createTicket = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  const parsed = createTicketSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid ticket.');
  }

  const config = await getAppConfig();
  const now = new Date();
  const nowIso = now.toISOString();
  const slaDueAt = new Date(now.getTime() + config.support.defaultSlaHours * 3600000).toISOString();

  const ref = db.collection('tickets').doc();
  await ref.set({
    id: ref.id,
    ...(parsed.data.bookingId ? { bookingId: parsed.data.bookingId } : {}),
    createdBy: ctx.uid,
    creatorRole: ctx.role === 'provider' ? 'provider' : 'customer',
    type: parsed.data.type,
    subject: parsed.data.subject,
    status: 'open',
    slaDueAt,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await ref.collection('messages').add({
    senderId: ctx.uid,
    senderRole: ctx.role,
    text: parsed.data.description,
    at: nowIso,
  });

  return { id: ref.id, slaDueAt, status: 'open' };
});

export const replyTicket = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  const parsed = replyTicketSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Reply text is required.');
  }

  const ref = db.doc(`tickets/${parsed.data.ticketId}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Ticket not found.');

  const ticket = snap.data() as { createdBy: string };
  const isStaff = ['super_admin', 'ops', 'support'].includes(ctx.role);
  if (ticket.createdBy !== ctx.uid && !isStaff) {
    throw new HttpsError('permission-denied', 'Cannot reply to this ticket.');
  }

  const nowIso = new Date().toISOString();
  const msgRef = ref.collection('messages').doc();
  await msgRef.set({
    id: msgRef.id,
    senderId: ctx.uid,
    senderRole: ctx.role,
    text: parsed.data.text,
    at: nowIso,
  });
  await ref.update({ updatedAt: nowIso });

  if (isStaff) {
    await createInAppNotification(ticket.createdBy, {
      title: 'Support reply',
      body: `There is a new reply on ticket ${parsed.data.ticketId}.`,
      type: 'support',
      link: '/support',
    });
  }

  return { ok: true, id: msgRef.id };
});

export const requestDataExport = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  const [profile, addresses, familyProfiles, bookings, tickets] = await Promise.all([
    db.doc(`customers/${ctx.uid}`).get(),
    db.collection(`customers/${ctx.uid}/addresses`).get(),
    db.collection(`customers/${ctx.uid}/profiles`).get(),
    db.collection('bookings').where('customerId', '==', ctx.uid).get(),
    db.collection('tickets').where('createdBy', '==', ctx.uid).get(),
  ]);

  await writeAuditLog({
    actor: ctx.uid,
    actorRole: ctx.role,
    action: 'data_export_requested',
    entity: 'customers',
    entityId: ctx.uid,
    ip: ctx.ip,
  });

  return {
    exportedAt: new Date().toISOString(),
    profile: profile.data() ?? null,
    addresses: addresses.docs.map((d) => d.data()),
    profiles: familyProfiles.docs.map((d) => d.data()),
    bookings: bookings.docs.map((d) => {
      const { commissionPaise: _c, providerPayoutPaise: _p, ...rest } = d.data();
      void _c;
      void _p;
      return rest;
    }),
    tickets: tickets.docs.map((d) => d.data()),
  };
});

export const requestDeletion = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  const nowIso = new Date().toISOString();
  const ref = db.collection('tickets').doc();
  await ref.set({
    id: ref.id,
    createdBy: ctx.uid,
    creatorRole: ctx.role === 'provider' ? 'provider' : 'customer',
    type: 'account_deletion',
    subject: 'Account deletion request',
    status: 'open',
    slaDueAt: addWorkingDaysIso(nowIso, 7),
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  await writeAuditLog({
    actor: ctx.uid,
    actorRole: ctx.role,
    action: 'account_deletion_requested',
    entity: 'customers',
    entityId: ctx.uid,
    ip: ctx.ip,
  });
  return { ok: true, ticketId: ref.id };
});

export const customerRegisterFcmToken = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  const { token } = (request.data ?? {}) as { token?: string };
  if (!token) throw new HttpsError('invalid-argument', 'FCM token required.');
  await db.doc(`customers/${ctx.uid}`).set(
    { fcmToken: token, updatedAt: new Date().toISOString() },
    { merge: true }
  );
  return { ok: true };
});

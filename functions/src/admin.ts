import { onCall, HttpsError } from 'firebase-functions/v2/https';
import {
  ADMIN_ROLES,
  AdminRole,
  AppConfig,
  BookingDoc,
  BookingStatus,
  CommissionRuleDoc,
  PriceRuleDoc,
  RefundDoc,
  ServiceDoc,
  addWorkingDaysIso,
  adminApproveRefundSchema,
  adminAssignBookingSchema,
  adminCouponSchema,
  adminIssueRefundSchema,
  adminPriceRuleSchema,
  adminSaveContentSchema,
  adminServiceSchema,
  assertBookingTransition,
} from '@pingme/shared';
import { auth, db, storage } from './firebase';
import {
  BASE_CALLABLE_OPTIONS,
  createInAppNotification,
  getAppConfig,
  requireAdmin,
  writeAuditLog,
} from './helpers';
import { issueRazorpayRefund } from './integrations/razorpay';

export const adminUpsertService = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'ops']);
  const parsed = adminServiceSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid service payload.');
  }
  if (parsed.data.maxQty < parsed.data.minQty) {
    throw new HttpsError('invalid-argument', 'maxQty must be >= minQty.');
  }

  const ref = db.doc(`services/${parsed.data.id}`);
  const existing = await ref.get();
  const prev = existing.exists ? (existing.data() as ServiceDoc) : undefined;
  const nextVersion = (prev?.version ?? 0) + 1;
  const nowIso = new Date().toISOString();

  const nextDoc: ServiceDoc = {
    ...parsed.data,
    version: nextVersion,
    updatedAt: nowIso,
  };

  const versionRef = db.collection('serviceVersions').doc(`${parsed.data.id}_v${nextVersion}`);
  await Promise.all([
    ref.set(nextDoc),
    versionRef.set({
      id: versionRef.id,
      serviceId: parsed.data.id,
      version: nextVersion,
      snapshot: nextDoc,
      by: ctx.uid,
      at: nowIso,
    }),
    writeAuditLog({
      actor: ctx.uid,
      actorRole: ctx.role,
      action: prev ? 'service_updated' : 'service_created',
      entity: 'services',
      entityId: parsed.data.id,
      before: prev ?? null,
      after: nextDoc,
      ip: ctx.ip,
    }),
  ]);

  // Bump catalogue cache version
  await db.doc('config/catalogueMeta').set({ version: Date.now(), updatedAt: nowIso }, { merge: true });
  return nextDoc;
});

export const adminSaveCategory = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'ops']);
  const data = request.data as { id: string; name: string; hint: string; icon: string; order: number; active: boolean; responseLabel: string };
  if (!data?.id || !data?.name) throw new HttpsError('invalid-argument', 'Category id and name are required.');

  const ref = db.doc(`categories/${data.id}`);
  const before = (await ref.get()).data() ?? null;
  const next = { ...data, updatedAt: new Date().toISOString() };
  await ref.set(next, { merge: true });
  await db.doc('config/catalogueMeta').set({ version: Date.now(), updatedAt: next.updatedAt }, { merge: true });
  await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'category_saved', entity: 'categories', entityId: data.id, before, after: next, ip: ctx.ip });
  return next;
});

export const adminSavePriceRuleDraft = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'ops']);
  const parsed = adminPriceRuleSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid price rule.');
  }

  const ref = parsed.data.id ? db.doc(`priceRules/${parsed.data.id}`) : db.collection('priceRules').doc();
  const existing = await ref.get();
  if (existing.exists && existing.data()?.status === 'published') {
    throw new HttpsError('failed-precondition', 'Published price rules cannot be edited. Create a new version instead.');
  }

  const versionSnap = await db.collection('priceRules').where('serviceId', '==', parsed.data.serviceId).get();
  const maxVersion = versionSnap.docs.reduce((max, d) => Math.max(max, (d.data().version as number) ?? 0), 0);
  const nowIso = new Date().toISOString();

  const rule: PriceRuleDoc = {
    id: ref.id,
    serviceId: parsed.data.serviceId,
    name: parsed.data.name,
    ...(parsed.data.overrideBasePricePaise !== undefined ? { overrideBasePricePaise: parsed.data.overrideBasePricePaise } : {}),
    ...(parsed.data.flatSurchargePaise !== undefined ? { flatSurchargePaise: parsed.data.flatSurchargePaise } : {}),
    ...(parsed.data.seasonMultiplier !== undefined ? { seasonMultiplier: parsed.data.seasonMultiplier } : {}),
    effectiveFrom: parsed.data.effectiveFrom,
    effectiveTo: parsed.data.effectiveTo,
    status: 'draft',
    version: existing.exists ? (existing.data()?.version as number) : maxVersion + 1,
    createdBy: ctx.uid,
    updatedAt: nowIso,
  };

  await ref.set(rule);
  await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'price_rule_draft_saved', entity: 'priceRules', entityId: ref.id, after: rule, ip: ctx.ip });
  return rule;
});

export const adminPublishPriceRule = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'ops']);
  const ruleId = String((request.data as { ruleId?: string })?.ruleId ?? '');
  if (!ruleId) throw new HttpsError('invalid-argument', 'ruleId is required.');

  const ref = db.doc(`priceRules/${ruleId}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Price rule not found.');
  const before = snap.data() as PriceRuleDoc;
  if (before.status === 'published') return before;

  const nowIso = new Date().toISOString();
  await ref.update({ status: 'published', publishedBy: ctx.uid, publishedAt: nowIso, updatedAt: nowIso });
  const after = { ...before, status: 'published', publishedBy: ctx.uid, publishedAt: nowIso, updatedAt: nowIso };
  await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'price_rule_published', entity: 'priceRules', entityId: ruleId, before, after, ip: ctx.ip });
  return after;
});

export const adminUpsertCommissionRule = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'finance']);
  const data = request.data as Omit<CommissionRuleDoc, 'createdBy' | 'updatedAt' | 'version'> & { id?: string };
  if (!data?.name || !data?.ruleType) {
    throw new HttpsError('invalid-argument', 'Commission rule name and ruleType are required.');
  }

  const ref = data.id ? db.doc(`commissionRules/${data.id}`) : db.collection('commissionRules').doc();
  const snap = await ref.get();
  const prev = snap.exists ? (snap.data() as CommissionRuleDoc) : undefined;
  const nowIso = new Date().toISOString();

  const next: CommissionRuleDoc = {
    id: ref.id,
    name: data.name,
    ...(data.serviceId ? { serviceId: data.serviceId } : {}),
    ...(data.categoryId ? { categoryId: data.categoryId } : {}),
    ruleType: data.ruleType,
    params: data.params ?? {},
    effectiveFrom: data.effectiveFrom ?? nowIso,
    ...(data.effectiveTo ? { effectiveTo: data.effectiveTo } : {}),
    status: data.status ?? 'draft',
    version: (prev?.version ?? 0) + 1,
    createdBy: ctx.uid,
    updatedAt: nowIso,
  };

  await ref.set(next);
  await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'commission_rule_saved', entity: 'commissionRules', entityId: ref.id, before: prev ?? null, after: next, ip: ctx.ip });
  return next;
});

export const adminUpsertCoupon = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'ops', 'finance']);
  const parsed = adminCouponSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid coupon data.');
  }

  const normalizedCode = parsed.data.code.toUpperCase();
  const ref = parsed.data.id ? db.doc(`coupons/${parsed.data.id}`) : db.collection('coupons').doc();
  const snap = await ref.get();
  const prev = snap.exists ? snap.data() : null;
  const nowIso = new Date().toISOString();

  const next = {
    id: ref.id,
    ...parsed.data,
    code: normalizedCode,
    usesLeft: snap.exists ? ((snap.data()?.usesLeft as number) ?? parsed.data.totalUsesLimit) : parsed.data.totalUsesLimit,
    monthlySpentPaise: snap.exists ? ((snap.data()?.monthlySpentPaise as number) ?? 0) : 0,
    updatedAt: nowIso,
  };

  await ref.set(next, { merge: true });
  await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'coupon_upserted', entity: 'coupons', entityId: ref.id, before: prev, after: next, ip: ctx.ip });
  return next;
});

export const adminSaveZone = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'ops']);
  const data = request.data as { id: string; name: string; center: { lat: number; lng: number }; radiusM?: number; activeCategories: string[]; active: boolean };
  if (!data?.id || !data?.name) throw new HttpsError('invalid-argument', 'Zone id and name required.');
  if (data.active && (!data.activeCategories || data.activeCategories.length === 0)) {
    throw new HttpsError('failed-precondition', 'A zone must have at least one active category before activation.');
  }

  const ref = db.doc(`zones/${data.id}`);
  const before = (await ref.get()).data() ?? null;
  const next = { ...data, updatedAt: new Date().toISOString() };
  await ref.set(next, { merge: true });
  await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'zone_saved', entity: 'zones', entityId: data.id, before, after: next, ip: ctx.ip });
  return next;
});

export const adminReviewProvider = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'ops']);
  const data = request.data as {
    providerId: string;
    action: 'approve' | 'reject' | 'suspend' | 'tier_override' | 'payout_hold';
    reason?: string;
    tier?: 'bronze' | 'silver' | 'gold' | 'platinum';
    payoutHold?: boolean;
  };
  if (!data?.providerId || !data?.action) throw new HttpsError('invalid-argument', 'providerId and action required.');
  if (['reject', 'suspend', 'tier_override'].includes(data.action) && !data.reason?.trim()) {
    throw new HttpsError('invalid-argument', 'A reason is required for this action.');
  }

  const ref = db.doc(`providers/${data.providerId}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Provider not found.');
  const before = snap.data();
  const nowIso = new Date().toISOString();

  const patch: Record<string, unknown> = { updatedAt: nowIso };
  if (data.action === 'approve') patch.status = 'approved';
  if (data.action === 'reject') {
    patch.status = 'rejected';
    patch.rejectionReason = data.reason;
  }
  if (data.action === 'suspend') {
    patch.status = 'suspended';
    patch.onlineFlag = false;
    patch.rejectionReason = data.reason;
  }
  if (data.action === 'tier_override' && data.tier) {
    patch.tier = data.tier;
    patch.tierOverrideReason = data.reason;
  }
  if (data.action === 'payout_hold') {
    patch.payoutHold = Boolean(data.payoutHold);
  }

  await ref.update(patch);
  await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: `provider_${data.action}`, entity: 'providers', entityId: data.providerId, before, after: { ...before, ...patch }, ip: ctx.ip });
  return { ok: true };
});

export const adminGetKycSignedUrl = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'ops']);
  const { storagePath, providerId } = request.data as { storagePath: string; providerId: string };
  if (!storagePath?.startsWith(`kyc/${providerId}/`)) {
    throw new HttpsError('invalid-argument', 'Invalid KYC document path.');
  }
  const [url] = await storage.bucket().file(storagePath).getSignedUrl({
    action: 'read',
    expires: Date.now() + 5 * 60 * 1000, // 5 minutes max
  });
  await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'kyc_viewed', entity: 'providers', entityId: providerId, after: { storagePath }, ip: ctx.ip });
  return { url, expiresInSeconds: 300, watermark: `${ctx.uid} · ${new Date().toISOString()}` };
});

export const adminAssignBooking = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'ops']);
  const parsed = adminAssignBookingSchema.safeParse(request.data);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid assignment payload.');

  const [bSnap, pSnap] = await Promise.all([
    db.doc(`bookings/${parsed.data.bookingId}`).get(),
    db.doc(`providers/${parsed.data.providerId}`).get(),
  ]);

  if (!bSnap.exists) throw new HttpsError('not-found', 'Booking not found.');
  if (!pSnap.exists) throw new HttpsError('not-found', 'Provider not found.');

  const booking = bSnap.data() as BookingDoc;
  const prov = pSnap.data() as { uid: string; firstName: string; name: string; rating: number; photoUrl?: string; status: string };
  if (prov.status !== 'approved') {
    throw new HttpsError('failed-precondition', 'Only approved providers can be assigned.');
  }

  const nextStatus: BookingStatus = booking.status === 'matching' ? 'confirmed' : booking.status;
  const nowIso = new Date().toISOString();

  await bSnap.ref.update({
    providerId: prov.uid,
    providerSummary: {
      uid: prov.uid,
      firstName: prov.firstName || prov.name.split(' ')[0] || 'Provider',
      rating: prov.rating ?? 0,
      ...(prov.photoUrl ? { photoUrl: prov.photoUrl } : {}),
    },
    status: nextStatus,
    updatedAt: nowIso,
  });

  await writeAuditLog({
    actor: ctx.uid,
    actorRole: ctx.role,
    action: 'booking_assigned',
    entity: 'bookings',
    entityId: booking.id,
    before: { providerId: booking.providerId ?? null, status: booking.status },
    after: { providerId: prov.uid, status: nextStatus, reason: parsed.data.reason ?? '' },
    ip: ctx.ip,
  });

  await createInAppNotification(booking.customerId, {
    title: 'Provider assigned',
    body: `${prov.firstName || 'A verified pro'} is confirmed for booking ${booking.id}.`,
    type: 'booking',
    link: `/bookings/${booking.id}`,
  });

  return { ok: true, status: nextStatus };
});

export const adminForceBookingStatus = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'ops']);
  const { bookingId, nextStatus, reason } = request.data as { bookingId: string; nextStatus: BookingStatus; reason: string };
  if (!bookingId || !nextStatus || !reason?.trim()) {
    throw new HttpsError('invalid-argument', 'bookingId, nextStatus, and reason are required.');
  }

  const ref = db.doc(`bookings/${bookingId}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Booking not found.');
  const booking = snap.data() as BookingDoc;
  assertBookingTransition(booking.status, nextStatus, ctx.role);

  await ref.update({ status: nextStatus, updatedAt: new Date().toISOString() });
  await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'booking_force_status', entity: 'bookings', entityId: bookingId, before: { status: booking.status }, after: { status: nextStatus, reason }, ip: ctx.ip });
  return { ok: true };
});

export const adminIssueRefund = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'finance', 'support']);
  const parsed = adminIssueRefundSchema.safeParse(request.data);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid refund payload.');

  const config = await getAppConfig();
  if (ctx.role === 'support' && parsed.data.amountPaise > config.refunds.supportMaxRefundPaise) {
    throw new HttpsError('permission-denied', 'Refund exceeds support role limit.');
  }

  // Idempotency check
  const existing = await db.collection('refunds').where('idempotencyKey', '==', parsed.data.idempotencyKey).limit(1).get();
  if (!existing.empty) return existing.docs[0].data();

  const bSnap = await db.doc(`bookings/${parsed.data.bookingId}`).get();
  if (!bSnap.exists) throw new HttpsError('not-found', 'Booking not found.');
  const booking = bSnap.data() as BookingDoc;
  const requiresSecond = parsed.data.amountPaise > config.refunds.dualApprovalThresholdPaise;
  const nowIso = new Date().toISOString();

  const ref = db.collection('refunds').doc();
  let status: RefundDoc['status'] = requiresSecond ? 'pending_approval' : 'processing';
  let razorpayRefundId: string | undefined;

  if (!requiresSecond && parsed.data.route === 'razorpay' && booking.paymentId) {
    const paySnap = await db.doc(`payments/${booking.paymentId}`).get();
    const rzPayId = paySnap.data()?.razorpayPaymentId as string | undefined;
    if (rzPayId) {
      const rz = await issueRazorpayRefund({
        paymentId: rzPayId,
        amountPaise: parsed.data.amountPaise,
        idempotencyKey: parsed.data.idempotencyKey,
        notes: { bookingId: booking.id, reason: parsed.data.reason },
      });
      razorpayRefundId = rz.id;
      status = rz.status === 'processed' ? 'processed' : 'processing';
    }
  }

  const refundDoc: RefundDoc = {
    id: ref.id,
    bookingId: booking.id,
    paymentId: booking.paymentId,
    customerId: booking.customerId,
    amountPaise: parsed.data.amountPaise,
    route: parsed.data.route,
    status,
    reason: parsed.data.reason,
    approvals: [{ adminUid: ctx.uid, adminRole: ctx.role as AdminRole, decision: 'approved', reason: parsed.data.reason, at: nowIso }],
    requiresSecondApproval: requiresSecond,
    ...(razorpayRefundId ? { razorpayRefundId } : {}),
    expectedCompletionDate: addWorkingDaysIso(nowIso, config.cancellation.standardRefundWorkingDays),
    requestedBy: ctx.uid,
    idempotencyKey: parsed.data.idempotencyKey,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await ref.set(refundDoc);
  await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'refund_issued', entity: 'refunds', entityId: ref.id, after: refundDoc, ip: ctx.ip });
  return refundDoc;
});

export const adminApproveRefund = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'finance']);
  const parsed = adminApproveRefundSchema.safeParse(request.data);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid refund approval.');

  const ref = db.doc(`refunds/${parsed.data.refundId}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Refund not found.');
  const refund = snap.data() as RefundDoc;
  if (refund.requestedBy === ctx.uid && refund.requiresSecondApproval) {
    throw new HttpsError('permission-denied', 'A different admin must provide second approval.');
  }

  const nowIso = new Date().toISOString();
  const approvals = [
    ...refund.approvals,
    { adminUid: ctx.uid, adminRole: ctx.role as AdminRole, decision: parsed.data.decision, reason: parsed.data.reason, at: nowIso },
  ];

  let nextStatus: RefundDoc['status'] = parsed.data.decision === 'rejected' ? 'rejected' : 'processing';
  let razorpayRefundId = refund.razorpayRefundId;

  if (parsed.data.decision === 'approved' && refund.route === 'razorpay' && refund.paymentId && !razorpayRefundId) {
    const paySnap = await db.doc(`payments/${refund.paymentId}`).get();
    const rzPayId = paySnap.data()?.razorpayPaymentId as string | undefined;
    if (rzPayId) {
      const rz = await issueRazorpayRefund({
        paymentId: rzPayId,
        amountPaise: refund.amountPaise,
        idempotencyKey: refund.idempotencyKey,
        notes: { bookingId: refund.bookingId, refundId: refund.id },
      });
      razorpayRefundId = rz.id;
      nextStatus = rz.status === 'processed' ? 'processed' : 'processing';
    }
  }

  await ref.update({
    approvals,
    status: nextStatus,
    ...(razorpayRefundId ? { razorpayRefundId } : {}),
    updatedAt: nowIso,
  });

  await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: `refund_${parsed.data.decision}`, entity: 'refunds', entityId: refund.id, before: refund, after: { status: nextStatus }, ip: ctx.ip });
  return { ok: true, status: nextStatus };
});

export const adminSaveContent = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'content']);
  const parsed = adminSaveContentSchema.safeParse(request.data);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid content payload.');

  const ref = parsed.data.id ? db.doc(`content/${parsed.data.id}`) : db.collection('content').doc();
  const before = (await ref.get()).data() ?? null;
  const nowIso = new Date().toISOString();
  const next = { id: ref.id, ...parsed.data, updatedAt: nowIso, updatedBy: ctx.uid };
  await ref.set(next, { merge: true });
  await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'content_saved', entity: 'content', entityId: ref.id, before, after: next, ip: ctx.ip });
  return next;
});

export const adminSaveConfig = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin']);
  const patch = request.data as Partial<AppConfig>;
  const ref = db.doc('config/app');
  const snap = await ref.get();
  const before = (snap.data() as AppConfig | undefined) ?? null;
  const nowIso = new Date().toISOString();
  const next = {
    ...(before ?? {}),
    ...patch,
    version: ((before?.version as number) ?? 0) + 1,
    updatedAt: nowIso,
    updatedBy: ctx.uid,
  };
  await ref.set(next, { merge: true });
  await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'config_updated', entity: 'config', entityId: 'app', before, after: next, ip: ctx.ip });
  return next;
});

export const adminBlockCustomer = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'support', 'ops']);
  const { customerId, blocked, reason } = request.data as { customerId: string; blocked: boolean; reason: string };
  if (!customerId || !reason?.trim()) throw new HttpsError('invalid-argument', 'customerId and reason required.');
  const ref = db.doc(`customers/${customerId}`);
  const before = (await ref.get()).data() ?? null;
  await ref.update({ blocked, blockedReason: reason, updatedAt: new Date().toISOString() });
  await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: blocked ? 'customer_blocked' : 'customer_unblocked', entity: 'customers', entityId: customerId, before, after: { blocked, reason }, ip: ctx.ip });
  return { ok: true };
});

export const adminManageTeam = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin']);
  const { action, uid, email, displayName, role, disabled } = request.data as {
    action: 'create' | 'update_role' | 'set_disabled';
    uid?: string;
    email?: string;
    displayName?: string;
    role?: AdminRole;
    disabled?: boolean;
  };

  if (action === 'update_role' && uid === ctx.uid && role !== 'super_admin') {
    throw new HttpsError('failed-precondition', 'A super_admin cannot remove their own super_admin role.');
  }

  const nowIso = new Date().toISOString();

  if (action === 'create') {
    if (!email || !role || !ADMIN_ROLES.includes(role)) {
      throw new HttpsError('invalid-argument', 'Valid email and admin role are required.');
    }
    const user = await auth.createUser({ email, displayName: displayName ?? email });
    await auth.setCustomUserClaims(user.uid, { role, uid: user.uid });
    const member = { uid: user.uid, email, displayName: displayName ?? email, role, disabled: false, totpEnrolled: false, createdAt: nowIso, updatedAt: nowIso };
    await db.doc(`adminTeam/${user.uid}`).set(member);
    await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'admin_created', entity: 'adminTeam', entityId: user.uid, after: member, ip: ctx.ip });
    return member;
  }

  if (!uid) throw new HttpsError('invalid-argument', 'uid is required.');
  const ref = db.doc(`adminTeam/${uid}`);
  const before = (await ref.get()).data() ?? null;

  if (action === 'update_role' && role && ADMIN_ROLES.includes(role)) {
    await auth.setCustomUserClaims(uid, { role, uid });
    await ref.update({ role, updatedAt: nowIso });
    await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'admin_role_updated', entity: 'adminTeam', entityId: uid, before, after: { role }, ip: ctx.ip });
    return { ok: true };
  }

  if (action === 'set_disabled') {
    if (uid === ctx.uid && disabled) {
      throw new HttpsError('failed-precondition', 'You cannot disable your own account.');
    }
    await auth.updateUser(uid, { disabled: Boolean(disabled) });
    await ref.update({ disabled: Boolean(disabled), updatedAt: nowIso });
    await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'admin_disabled_changed', entity: 'adminTeam', entityId: uid, before, after: { disabled: Boolean(disabled) }, ip: ctx.ip });
    return { ok: true };
  }

  throw new HttpsError('invalid-argument', 'Unsupported team action.');
});

export const adminSaveNotificationTemplate = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAdmin(request, ['super_admin', 'content']);
  const data = request.data as { id: string; channel: 'sms' | 'email' | 'push' | 'in_app'; name: string; subject?: string; body: string; variables: string[] };
  if (!data?.id || !data?.body) throw new HttpsError('invalid-argument', 'Template id and body required.');
  const ref = db.doc(`notificationTemplates/${data.id}`);
  const before = (await ref.get()).data() ?? null;
  const next = { ...data, updatedAt: new Date().toISOString(), updatedBy: ctx.uid };
  await ref.set(next, { merge: true });
  await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'template_saved', entity: 'notificationTemplates', entityId: data.id, before, after: next, ip: ctx.ip });
  return next;
});

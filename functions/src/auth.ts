import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import {
  approveQrSessionSchema,
  checkOtpRequestLimits,
  claimQrSessionSchema,
  maskPhone,
  requestOtpSchema,
  verifyOtpSchema,
} from '@pingme/shared';
import { randomInt } from 'node:crypto';
import { auth, db } from './firebase';
import {
  BASE_CALLABLE_OPTIONS,
  extractClientIp,
  generateOpaqueToken,
  getAppConfig,
  getOtpSecret,
  getQrSecret,
  hmacSha256Hex,
  logSafe,
  requireAuth,
  safeCompareHex,
  writeAuditLog,
} from './helpers';
import { sendFast2SmsOtp } from './integrations/fast2sms';

export const requestOtp = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const parsed = requestOtpSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid phone number.');
  }

  const config = await getAppConfig();
  const now = new Date();
  const nowIso = now.toISOString();
  const hourBucket = nowIso.slice(0, 13);
  const ip = extractClientIp(request);

  const secret = getOtpSecret();
  const phoneKey = hmacSha256Hex(parsed.data.phone, secret).slice(0, 24);
  const ipKey = hmacSha256Hex(ip, secret).slice(0, 24);

  const phoneLimitRef = db.doc(`otp_rate_limits/phone_${phoneKey}_${hourBucket}`);
  const ipLimitRef = db.doc(`otp_rate_limits/ip_${ipKey}_${hourBucket}`);
  const otpRef = db.doc(`otp_codes/${phoneKey}`);

  const [phoneLimitSnap, ipLimitSnap, existingOtpSnap] = await Promise.all([
    phoneLimitRef.get(),
    ipLimitRef.get(),
    otpRef.get(),
  ]);

  const limitCheck = checkOtpRequestLimits({
    phoneCountInHour: (phoneLimitSnap.data()?.count as number) ?? 0,
    ipCountInHour: (ipLimitSnap.data()?.count as number) ?? 0,
    maxPerPhonePerHour: config.otp.maxRequestsPerPhonePerHour,
    maxPerIpPerHour: config.otp.maxRequestsPerIpPerHour,
    lockedUntilIso: existingOtpSnap.data()?.lockedUntil as string | undefined,
    nowIso,
  });

  if (!limitCheck.allowed) {
    throw new HttpsError('resource-exhausted', limitCheck.message ?? 'Rate limit exceeded.');
  }

  const digits = config.otp.length;
  const min = Math.pow(10, digits - 1);
  const max = Math.pow(10, digits);
  const code = String(randomInt(min, max));
  const codeHash = hmacSha256Hex(code, secret);
  const expiresAt = new Date(now.getTime() + config.otp.expirySeconds * 1000).toISOString();

  await Promise.all([
    otpRef.set({
      codeHash,
      role: parsed.data.role,
      failedAttempts: 0,
      expiresAt,
      createdAt: nowIso,
    }),
    phoneLimitRef.set({ count: ((phoneLimitSnap.data()?.count as number) ?? 0) + 1, updatedAt: nowIso }, { merge: true }),
    ipLimitRef.set({ count: ((ipLimitSnap.data()?.count as number) ?? 0) + 1, updatedAt: nowIso }, { merge: true }),
  ]);

  await sendFast2SmsOtp({
    phone: parsed.data.phone,
    otpCode: code,
    dltTemplateId: config.otp.fast2smsDltTemplateId,
  });

  const monthKey = nowIso.slice(0, 7);
  await db.doc(`usage_counters/sms_${monthKey}`).set(
    {
      count: ((await db.doc(`usage_counters/sms_${monthKey}`).get()).data()?.count ?? 0) + 1,
      updatedAt: nowIso,
    },
    { merge: true }
  );

  logSafe('otp_requested', { role: parsed.data.role, expirySeconds: config.otp.expirySeconds });

  return {
    ok: true,
    expiresAt,
    // Return devOnlyCode strictly inside local emulator for automated smoke testing
    ...(process.env.FUNCTIONS_EMULATOR === 'true' ? { devOnlyCode: code } : {}),
  };
});

export const verifyOtp = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const parsed = verifyOtpSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid OTP input.');
  }

  const config = await getAppConfig();
  const secret = getOtpSecret();
  const now = new Date();
  const nowIso = now.toISOString();
  const phoneKey = hmacSha256Hex(parsed.data.phone, secret).slice(0, 24);
  const otpRef = db.doc(`otp_codes/${phoneKey}`);
  const snap = await otpRef.get();

  if (!snap.exists) {
    throw new HttpsError('not-found', 'OTP expired or not found. Please request a new code.');
  }

  const data = snap.data() as {
    codeHash: string;
    failedAttempts: number;
    expiresAt: string;
    lockedUntil?: string;
    role: 'customer' | 'provider';
  };

  if (data.lockedUntil && new Date(data.lockedUntil).getTime() > now.getTime()) {
    throw new HttpsError('resource-exhausted', 'Account locked due to too many failed attempts.');
  }

  if (new Date(data.expiresAt).getTime() < now.getTime()) {
    await otpRef.delete();
    throw new HttpsError('deadline-exceeded', 'OTP has expired. Please request a new code.');
  }

  const candidateHash = hmacSha256Hex(parsed.data.code, secret);
  if (!safeCompareHex(candidateHash, data.codeHash)) {
    const failedAttempts = (data.failedAttempts ?? 0) + 1;
    if (failedAttempts >= config.otp.maxFailedAttempts) {
      const lockedUntil = new Date(now.getTime() + config.otp.lockMinutes * 60 * 1000).toISOString();
      await otpRef.update({ failedAttempts, lockedUntil });
      throw new HttpsError('resource-exhausted', 'Too many failed attempts. Please try again in 30 minutes.');
    }
    await otpRef.update({ failedAttempts });
    throw new HttpsError('permission-denied', 'That code does not match. Try again.');
  }

  // Consume OTP immediately on success
  await otpRef.delete();

  const uid = `u_${phoneKey}`;
  const role = parsed.data.role;
  const masked = maskPhone(parsed.data.phone);

  try {
    await auth.getUser(uid);
  } catch {
    await auth.createUser({ uid, phoneNumber: parsed.data.phone.startsWith('+') ? parsed.data.phone : `+91${parsed.data.phone.slice(-10)}` });
  }

  await auth.setCustomUserClaims(uid, { role, uid });

  // Ensure profile exists on first login
  if (role === 'customer') {
    const custRef = db.doc(`customers/${uid}`);
    const custSnap = await custRef.get();
    if (!custSnap.exists) {
      await custRef.set({
        uid,
        name: 'PINGME Customer',
        phoneMasked: masked,
        consent: {
          bookingMessages: true,
          offers: false,
          version: '1.0',
          updatedAt: nowIso,
        },
        blocked: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  } else {
    const provRef = db.doc(`providers/${uid}`);
    const provSnap = await provRef.get();
    if (!provSnap.exists) {
      await provRef.set({
        uid,
        name: '',
        firstName: '',
        phoneMasked: masked,
        categories: [],
        zones: [],
        tier: 'bronze',
        status: 'onboarding',
        rating: 0,
        ratingCount: 0,
        reliability: { onTimePercent: 100, noShowCount: 0, completedCount: 0, cancelledByProviderCount: 0 },
        onlineFlag: false,
        payoutHold: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  const customToken = await auth.createCustomToken(uid, { role, uid });
  logSafe('otp_verified', { role });

  return { ok: true, customToken, uid, role, phoneMasked: masked };
});

export const createQrSession = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const config = await getAppConfig();
  const secret = getQrSecret();
  const sessionId = generateOpaqueToken(12);
  const rawToken = generateOpaqueToken(24);
  const tokenHash = hmacSha256Hex(rawToken, secret);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + config.qr.expirySeconds * 1000).toISOString();

  const browserInfo = String((request.data as { browserInfo?: string } | undefined)?.browserInfo ?? 'Web browser').slice(0, 120);
  const approxLocation = String((request.data as { approxLocation?: string } | undefined)?.approxLocation ?? 'India').slice(0, 80);

  await db.doc(`qr_sessions/${sessionId}`).set({
    id: sessionId,
    tokenHash,
    status: 'pending',
    browserInfo,
    approxLocation,
    expiresAt,
    createdAt: now.toISOString(),
  });

  const domain = process.env.NEXT_PUBLIC_APP_DOMAIN ?? 'https://pingme.app';
  const approveUrl = `${domain}/qr-approve?s=${sessionId}&t=${rawToken}`;

  return { sessionId, token: rawToken, approveUrl, expiresAt };
});

export const pollQrSession = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const parsed = claimQrSessionSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid session parameters.');
  }

  const snap = await db.doc(`qr_sessions/${parsed.data.sessionId}`).get();
  if (!snap.exists) return { status: 'expired' };

  const data = snap.data() as { tokenHash: string; status: string; expiresAt: string; deviceName?: string };
  if (!safeCompareHex(hmacSha256Hex(parsed.data.token, getQrSecret()), data.tokenHash)) {
    throw new HttpsError('permission-denied', 'Invalid QR session token.');
  }
  if (new Date(data.expiresAt).getTime() < Date.now() && data.status === 'pending') {
    return { status: 'expired' };
  }
  return { status: data.status, deviceName: data.deviceName ?? null, expiresAt: data.expiresAt };
});

export const approveQrSession = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  const parsed = approveQrSessionSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid approval request.');
  }

  const ref = db.doc(`qr_sessions/${parsed.data.sessionId}`);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'QR session not found.');
  }

  const data = snap.data() as { tokenHash: string; status: string; expiresAt: string; browserInfo?: string; approxLocation?: string };
  if (!safeCompareHex(hmacSha256Hex(parsed.data.token, getQrSecret()), data.tokenHash)) {
    throw new HttpsError('permission-denied', 'Invalid QR token.');
  }

  if (new Date(data.expiresAt).getTime() < Date.now()) {
    await ref.update({ status: 'expired' });
    throw new HttpsError('deadline-exceeded', 'This QR code has expired.');
  }

  if (data.status !== 'pending') {
    throw new HttpsError('failed-precondition', 'This QR session has already been used or revoked.');
  }

  if (parsed.data.action === 'revoke') {
    await ref.update({ status: 'revoked', revokedByUid: ctx.uid, updatedAt: new Date().toISOString() });
    await writeAuditLog({ actor: ctx.uid, actorRole: ctx.role, action: 'qr_revoked', entity: 'qr_sessions', entityId: parsed.data.sessionId, ip: ctx.ip });
    return { ok: true, status: 'revoked' };
  }

  await ref.update({
    status: 'approved',
    approvedByUid: ctx.uid,
    approvedByRole: ctx.role,
    deviceName: parsed.data.deviceName,
    approvedAt: new Date().toISOString(),
  });

  return { ok: true, status: 'approved', browserInfo: data.browserInfo, approxLocation: data.approxLocation };
});

export const claimQrSession = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const parsed = claimQrSessionSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid claim parameters.');
  }

  const ref = db.doc(`qr_sessions/${parsed.data.sessionId}`);
  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError('not-found', 'QR session not found.');
    const data = snap.data() as {
      tokenHash: string;
      status: string;
      expiresAt: string;
      approvedByUid?: string;
      approvedByRole?: 'customer' | 'provider';
    };

    if (!safeCompareHex(hmacSha256Hex(parsed.data.token, getQrSecret()), data.tokenHash)) {
      throw new HttpsError('permission-denied', 'Invalid QR token.');
    }
    if (new Date(data.expiresAt).getTime() < Date.now()) {
      tx.update(ref, { status: 'expired' });
      throw new HttpsError('deadline-exceeded', 'QR session expired.');
    }
    if (data.status !== 'approved' || !data.approvedByUid) {
      throw new HttpsError('failed-precondition', 'QR session is not ready or already used.');
    }

    tx.update(ref, { status: 'used', claimedAt: new Date().toISOString() });
    return { uid: data.approvedByUid, role: data.approvedByRole ?? 'customer' };
  });

  const customToken = await auth.createCustomToken(result.uid, { role: result.role, uid: result.uid });
  return { ok: true, customToken, uid: result.uid, role: result.role };
});

export const fast2smsWebhook = onRequest(
  { region: 'asia-south1', timeoutSeconds: 15, memory: '128MiB' },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).send('Method Not Allowed');
      return;
    }
    const body = (req.body ?? {}) as { request_id?: string; status?: string };
    logSafe('fast2sms_delivery_report', {
      hasRequestId: Boolean(body.request_id),
      status: String(body.status ?? 'unknown'),
    });
    res.status(200).json({ ok: true });
  }
);

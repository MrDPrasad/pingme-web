import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto';
import { HttpsError, CallableRequest } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { AdminRole, AppConfig, UserRole } from '@pingme/shared';
import { db } from './firebase';

export const ENFORCE_APP_CHECK = process.env.FUNCTIONS_EMULATOR !== 'true';
export const DEFAULT_REGION = 'asia-south1';

export const BASE_CALLABLE_OPTIONS = {
  region: DEFAULT_REGION,
  enforceAppCheck: ENFORCE_APP_CHECK,
  timeoutSeconds: 30,
  memory: '256MiB' as const,
};

export interface AuthContext {
  uid: string;
  role: UserRole;
  totpEnrolled: boolean;
  ip?: string;
}

export function extractClientIp(request: CallableRequest<unknown>): string {
  const fwd = request.rawRequest?.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string') return fwd.split(',')[0].trim();
  return request.rawRequest?.ip ?? 'unknown';
}

export function requireAuth(request: CallableRequest<unknown>): AuthContext {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Please sign in to continue.');
  }
  const role = (request.auth.token.role as UserRole | undefined) ?? 'customer';
  const firebaseClaim = request.auth.token.firebase as { sign_in_second_factor?: string } | undefined;
  return {
    uid: request.auth.uid,
    role,
    totpEnrolled: firebaseClaim?.sign_in_second_factor === 'totp',
    ip: extractClientIp(request),
  };
}

export function requireAdmin(
  request: CallableRequest<unknown>,
  allowedRoles: readonly AdminRole[]
): AuthContext {
  const ctx = requireAuth(request);
  if (!allowedRoles.includes(ctx.role as AdminRole)) {
    throw new HttpsError('permission-denied', 'Insufficient admin permissions for this action.');
  }
  const requireMfa = process.env.FUNCTIONS_EMULATOR !== 'true';
  if (requireMfa && !ctx.totpEnrolled) {
    throw new HttpsError('failed-precondition', 'TOTP two-factor authentication is required for admin actions.');
  }
  return ctx;
}

export async function getAppConfig(): Promise<AppConfig> {
  const snap = await db.doc('config/app').get();
  if (!snap.exists) {
    throw new HttpsError(
      'failed-precondition',
      'Application config document (config/app) is missing. Run scripts/seed.mjs.'
    );
  }
  return snap.data() as AppConfig;
}

export function hmacSha256Hex(value: string, secret: string): string {
  return createHmac('sha256', secret).update(value, 'utf8').digest('hex');
}

export function safeCompareHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function generateOpaqueToken(bytes = 24): string {
  return randomBytes(bytes).toString('hex');
}

export async function writeAuditLog(entry: {
  actor: string;
  actorRole: UserRole | 'system' | 'webhook';
  action: string;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
}): Promise<void> {
  const ref = db.collection('auditLog').doc();
  await ref.set({
    id: ref.id,
    actor: entry.actor,
    actorRole: entry.actorRole,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId,
    before: entry.before ?? null,
    after: entry.after ?? null,
    ip: entry.ip ?? 'internal',
    at: new Date().toISOString(),
  });
}

export async function createInAppNotification(
  uid: string,
  item: { title: string; body: string; type: 'booking' | 'payment' | 'support' | 'offer' | 'system'; link?: string }
): Promise<void> {
  const ref = db.collection('notifications').doc(uid).collection('items').doc();
  await ref.set({
    id: ref.id,
    title: item.title,
    body: item.body,
    type: item.type,
    link: item.link ?? null,
    read: false,
    at: new Date().toISOString(),
  });
}

export function logSafe(event: string, meta: Record<string, string | number | boolean | undefined>): void {
  // Never pass phone, email, OTP, card, or address PII into meta.
  logger.info(event, meta);
}

export function getOtpSecret(): string {
  // TODO(credential): Bind OTP_HMAC_SECRET via Google Cloud Secret Manager in production.
  const secret = process.env.OTP_HMAC_SECRET;
  if (secret) return secret;
  if (process.env.FUNCTIONS_EMULATOR === 'true') {
    return 'dev-emulator-only-otp-secret';
  }
  throw new HttpsError('failed-precondition', 'OTP_HMAC_SECRET is not configured.');
}

export function getQrSecret(): string {
  // TODO(credential): Bind QR_TOKEN_HMAC_SECRET via Google Cloud Secret Manager in production.
  const secret = process.env.QR_TOKEN_HMAC_SECRET;
  if (secret) return secret;
  if (process.env.FUNCTIONS_EMULATOR === 'true') {
    return 'dev-emulator-only-qr-secret';
  }
  throw new HttpsError('failed-precondition', 'QR_TOKEN_HMAC_SECRET is not configured.');
}

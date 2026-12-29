import { GeoPointLike, ZoneDoc } from './types';

const PHONE_REGEX = /(?:\+?\d[\d\s\-().]{7,}\d)/g;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const URL_REGEX = /(?:https?:\/\/|www\.)\S+|\b[a-zA-Z0-9-]+\.(?:com|in|net|org|co|me|app|io|ly|wa\.me)\b/gi;

export interface FilterResult {
  allowed: boolean;
  reasons: Array<'phone' | 'email' | 'link'>;
  sanitized: string;
}

export function filterOffPlatformContent(input: string): FilterResult {
  const reasons: Array<'phone' | 'email' | 'link'> = [];
  let sanitized = input;

  if (PHONE_REGEX.test(input)) {
    reasons.push('phone');
    sanitized = sanitized.replace(PHONE_REGEX, '[hidden]');
  }
  PHONE_REGEX.lastIndex = 0;

  if (EMAIL_REGEX.test(input)) {
    reasons.push('email');
    sanitized = sanitized.replace(EMAIL_REGEX, '[hidden]');
  }
  EMAIL_REGEX.lastIndex = 0;

  if (URL_REGEX.test(input)) {
    reasons.push('link');
    sanitized = sanitized.replace(URL_REGEX, '[hidden]');
  }
  URL_REGEX.lastIndex = 0;

  return {
    allowed: reasons.length === 0,
    reasons,
    sanitized,
  };
}

export interface OtpRateLimitCheck {
  allowed: boolean;
  reason?: 'PHONE_LIMIT' | 'IP_LIMIT' | 'LOCKED' | 'MAX_ATTEMPTS';
  message?: string;
}

export function checkOtpRequestLimits(params: {
  phoneCountInHour: number;
  ipCountInHour: number;
  maxPerPhonePerHour: number;
  maxPerIpPerHour: number;
  lockedUntilIso?: string;
  nowIso: string;
}): OtpRateLimitCheck {
  if (params.lockedUntilIso && new Date(params.lockedUntilIso).getTime() > new Date(params.nowIso).getTime()) {
    return {
      allowed: false,
      reason: 'LOCKED',
      message: 'Too many failed attempts. Please try again later.',
    };
  }
  if (params.phoneCountInHour >= params.maxPerPhonePerHour) {
    return {
      allowed: false,
      reason: 'PHONE_LIMIT',
      message: 'Too many OTP requests for this phone number. Please try again in an hour.',
    };
  }
  if (params.ipCountInHour >= params.maxPerIpPerHour) {
    return {
      allowed: false,
      reason: 'IP_LIMIT',
      message: 'Too many OTP requests from this network. Please try again later.',
    };
  }
  return { allowed: true };
}

export function haversineDistanceM(a: GeoPointLike, b: GeoPointLike): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function isPointInPolygon(point: GeoPointLike, polygon: readonly GeoPointLike[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lat;
    const yi = polygon[i].lng;
    const xj = polygon[j].lat;
    const yj = polygon[j].lng;

    const intersect =
      yi > point.lng !== yj > point.lng &&
      point.lat < ((xj - xi) * (point.lng - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isPointInZone(point: GeoPointLike, zone: ZoneDoc): boolean {
  if (!zone.active) return false;
  if (zone.polygon && zone.polygon.length >= 3) {
    return isPointInPolygon(point, zone.polygon);
  }
  if (zone.radiusM !== undefined && zone.radiusM > 0) {
    return haversineDistanceM(point, zone.center) <= zone.radiusM;
  }
  return false;
}

export function findMatchingZone(
  point: GeoPointLike,
  zones: readonly ZoneDoc[]
): ZoneDoc | undefined {
  return zones.find((z) => isPointInZone(point, z));
}

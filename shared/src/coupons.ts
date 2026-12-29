import { CouponDoc } from './types';
import { paiseToInrString } from './format';

export interface ValidateCouponContext {
  coupon: CouponDoc | undefined;
  code: string;
  serviceId: string;
  subtotalPaise: number;
  userRedemptionCount: number;
  nowIso: string;
}

export type CouponValidationResult =
  | { ok: true; couponId: string; code: string; discountPaise: number; message: string }
  | { ok: false; reasonCode: string; message: string };

export function evaluateCoupon(ctx: ValidateCouponContext): CouponValidationResult {
  const normalized = ctx.code.trim().toUpperCase();
  if (!normalized) {
    return { ok: false, reasonCode: 'EMPTY', message: 'Enter a coupon code.' };
  }

  const { coupon } = ctx;
  if (!coupon || coupon.code.toUpperCase() !== normalized) {
    return { ok: false, reasonCode: 'NOT_FOUND', message: 'Coupon code not recognised.' };
  }

  if (!coupon.active) {
    return { ok: false, reasonCode: 'INACTIVE', message: 'This coupon is no longer active.' };
  }

  const nowMs = new Date(ctx.nowIso).getTime();
  const validFromMs = new Date(coupon.validFrom).getTime();
  const validToMs = new Date(coupon.validTo).getTime();
  if (nowMs < validFromMs) {
    return { ok: false, reasonCode: 'NOT_STARTED', message: 'This coupon is not active yet.' };
  }
  if (nowMs > validToMs) {
    return { ok: false, reasonCode: 'EXPIRED', message: 'This coupon has expired.' };
  }

  if (coupon.usesLeft <= 0) {
    return { ok: false, reasonCode: 'EXHAUSTED', message: 'This coupon has reached its usage limit.' };
  }

  if (ctx.userRedemptionCount >= coupon.perUserLimit) {
    return {
      ok: false,
      reasonCode: 'USER_LIMIT',
      message: 'You have already used this coupon the maximum number of times.',
    };
  }

  if (coupon.serviceScope.length > 0 && !coupon.serviceScope.includes(ctx.serviceId)) {
    return {
      ok: false,
      reasonCode: 'WRONG_SERVICE',
      message: 'This coupon does not apply to the selected service.',
    };
  }

  if (ctx.subtotalPaise < coupon.minOrderPaise) {
    return {
      ok: false,
      reasonCode: 'MIN_ORDER',
      message: `Minimum order of ${paiseToInrString(coupon.minOrderPaise)} required for ${coupon.code}.`,
    };
  }

  let rawDiscountPaise = 0;
  if (coupon.type === 'flat') {
    rawDiscountPaise = Math.round(coupon.value);
  } else {
    rawDiscountPaise = Math.round((ctx.subtotalPaise * coupon.value) / 100);
    if (coupon.capPaise !== undefined && coupon.capPaise > 0) {
      rawDiscountPaise = Math.min(rawDiscountPaise, coupon.capPaise);
    }
  }

  const discountPaise = Math.max(0, Math.min(rawDiscountPaise, ctx.subtotalPaise));

  if (coupon.monthlyBudgetPaise > 0 && coupon.monthlySpentPaise + discountPaise > coupon.monthlyBudgetPaise) {
    return {
      ok: false,
      reasonCode: 'BUDGET_EXCEEDED',
      message: 'This offer has reached its monthly budget.',
    };
  }

  return {
    ok: true,
    couponId: coupon.id,
    code: coupon.code,
    discountPaise,
    message: `${coupon.code} applied. ${paiseToInrString(discountPaise)} off.`,
  };
}

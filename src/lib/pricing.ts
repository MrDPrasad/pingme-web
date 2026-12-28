import { COUPONS, ServiceUnit, getServiceById } from './data';

const MULTIPLIABLE_UNITS: ServiceUnit[] = ['person', 'seat', 'piece', 'saree'];

export function isMultipliableUnit(unit: ServiceUnit): boolean {
  return MULTIPLIABLE_UNITS.includes(unit);
}

export function inr(n: number): string {
  return `₹${n.toLocaleString('en-IN')}`;
}

export interface PriceLine {
  name: string;
  qty: number;
  amount: number;
}

export function buildLines(
  serviceId: string,
  qty: number,
  addonIds: string[]
): PriceLine[] {
  const lines: PriceLine[] = [];
  const main = getServiceById(serviceId);
  if (!main) return lines;

  const mainQty = isMultipliableUnit(main.unit) ? Math.max(1, qty) : 1;
  lines.push({
    name: main.name,
    qty: mainQty,
    amount: main.price * mainQty,
  });

  for (const addonId of addonIds) {
    if (addonId === serviceId) continue;
    const addon = getServiceById(addonId);
    if (!addon) continue;
    const addonQty = isMultipliableUnit(addon.unit) ? Math.max(1, qty) : 1;
    lines.push({
      name: addon.name,
      qty: addonQty,
      amount: addon.price * addonQty,
    });
  }

  return lines;
}

export type CouponResult =
  | { ok: true; code: string; discount: number; message: string }
  | { ok: false; message: string };

export function checkCoupon(input: string, subtotal: number): CouponResult {
  const code = input.trim().toUpperCase();
  if (!code) {
    return { ok: false, message: 'Enter a coupon code.' };
  }

  const coupon = COUPONS.find((c) => c.code.toUpperCase() === code && c.active);
  if (!coupon) {
    return { ok: false, message: 'Coupon code not recognised.' };
  }

  if (subtotal < coupon.minOrder) {
    return {
      ok: false,
      message: `Minimum order of ${inr(coupon.minOrder)} required for ${coupon.code}.`,
    };
  }

  const discount = Math.min(coupon.discount, subtotal);
  return {
    ok: true,
    code: coupon.code,
    discount,
    message: `${coupon.code} applied. ${inr(discount)} off.`,
  };
}

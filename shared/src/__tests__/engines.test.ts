import { describe, it, expect } from 'vitest';
import {
  computeQuote,
  computeCommission,
  evaluateCoupon,
  calculateRefundEligibility,
  addWorkingDaysIso,
  canTransitionBooking,
  assertBookingTransition,
  getBookingStep,
  isLiveLocationAllowed,
  filterOffPlatformContent,
  checkOtpRequestLimits,
  haversineDistanceM,
  isPointInZone,
  findMatchingZone,
  inr,
  paiseToInrString,
  maskPhone,
  parseSlotStartIso,
  ServiceDoc,
  PriceRuleDoc,
  CommissionRuleDoc,
  CouponDoc,
  ZoneDoc,
} from '../index';

const makeService = (overrides: Partial<ServiceDoc> = {}): ServiceDoc => ({
  id: 'plumb',
  category: 'fix',
  name: 'Plumbing',
  desc: 'Leaks and taps',
  details: 'Covers minor repairs',
  unit: 'visit',
  basePricePaise: 19900,
  minQty: 1,
  maxQty: 10,
  durationMinutes: 60,
  requiredSkills: ['plumbing'],
  zones: ['puttur-central'],
  isAddon: false,
  popular: true,
  published: true,
  archived: false,
  image: '/images/services/plumb.jpg',
  version: 1,
  updatedAt: '2026-12-01T00:00:00.000Z',
  ...overrides,
});

describe('Pricing Engine', () => {
  it('computes base visit price without multiplying non-multipliable units', () => {
    const quote = computeQuote({
      service: makeService({ unit: 'visit', basePricePaise: 19900 }),
      addons: [],
      qty: 3,
      priceRules: [],
      targetIso: '2027-01-10T04:00:00.000Z',
    });
    expect(quote.lines[0].qty).toBe(1);
    expect(quote.subtotalPaise).toBe(19900);
    expect(quote.totalPaise).toBe(19900);
  });

  it('multiplies multipliable units and adds add-ons', () => {
    const guest = makeService({ id: 'guest', category: 'beauty', unit: 'person', basePricePaise: 80000, maxQty: 20 });
    const saree = makeService({ id: 'drape', category: 'beauty', unit: 'saree', basePricePaise: 15000, isAddon: true, maxQty: 20 });
    const hair = makeService({ id: 'hair', category: 'beauty', unit: 'booking', basePricePaise: 20000, isAddon: true, maxQty: 20 });

    const quote = computeQuote({
      service: guest,
      addons: [saree, hair],
      qty: 3,
      priceRules: [],
      targetIso: '2027-01-10T04:00:00.000Z',
    });
    expect(quote.subtotalPaise).toBe(240000 + 45000 + 20000);
    expect(quote.totalPaise).toBe(305000);
  });

  it('applies latest published price rule with season multiplier and surcharge', () => {
    const rule: PriceRuleDoc = {
      id: 'pr1',
      serviceId: 'bridal',
      name: 'Wedding season',
      seasonMultiplier: 1.2,
      flatSurchargePaise: 50000,
      effectiveFrom: '2027-01-01T00:00:00.000Z',
      effectiveTo: '2027-03-31T23:59:59.000Z',
      status: 'published',
      version: 2,
      createdBy: 'admin',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    const draftRule: PriceRuleDoc = { ...rule, id: 'pr2', version: 3, status: 'draft', seasonMultiplier: 2.0 };

    const quote = computeQuote({
      service: makeService({ id: 'bridal', unit: 'booking', basePricePaise: 500000 }),
      addons: [],
      qty: 1,
      priceRules: [rule, draftRule],
      targetIso: '2027-02-14T04:00:00.000Z',
      discountPaise: 50000,
      appliedCouponCode: 'WELCOME50',
    });
    expect(quote.subtotalPaise).toBe(600000);
    expect(quote.surchargesPaise).toBe(50000);
    expect(quote.discountPaise).toBe(50000);
    expect(quote.totalPaise).toBe(600000);
    expect(quote.priceRuleVersions['bridal']).toBe(2);
  });

  it('rejects quantity outside service min/max bounds', () => {
    expect(() =>
      computeQuote({
        service: makeService({ minQty: 2, maxQty: 5 }),
        addons: [],
        qty: 1,
        priceRules: [],
        targetIso: '2027-01-10T04:00:00.000Z',
      })
    ).toThrow(/between 2 and 5/);
  });
});

describe('Commission Engine', () => {
  const base: Omit<CommissionRuleDoc, 'ruleType' | 'params'> = {
    id: 'cr1',
    name: 'Test rule',
    effectiveFrom: '2026-01-01T00:00:00.000Z',
    status: 'published',
    version: 1,
    createdBy: 'admin',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  it('supports flat_booking', () => {
    const res = computeCommission({ ...base, ruleType: 'flat_booking', params: { flatAmountPaise: 5000 } }, 19900, 1);
    expect(res.commissionPaise).toBe(5000);
    expect(res.providerPayoutPaise).toBe(14900);
  });

  it('supports per_person / per_saree / per_piece', () => {
    const res = computeCommission({ ...base, ruleType: 'per_saree', params: { perUnitPaise: 3000 } }, 45000, 3);
    expect(res.commissionPaise).toBe(9000);
    expect(res.providerPayoutPaise).toBe(36000);
  });

  it('supports percent_with_min', () => {
    const low = computeCommission({ ...base, ruleType: 'percent_with_min', params: { percent: 10, minCommissionPaise: 5000 } }, 20000, 1);
    expect(low.commissionPaise).toBe(5000);

    const high = computeCommission({ ...base, ruleType: 'percent_with_min', params: { percent: 15, minCommissionPaise: 5000 } }, 100000, 1);
    expect(high.commissionPaise).toBe(15000);
  });

  it('supports banded_percent (e.g. ₹500 up to ₹3,000, then 15% above)', () => {
    const rule: CommissionRuleDoc = {
      ...base,
      ruleType: 'banded_percent',
      params: { baseUpToPaise: 300000, baseCommissionPaise: 50000, abovePercent: 15 },
    };
    expect(computeCommission(rule, 250000, 1).commissionPaise).toBe(50000);
    expect(computeCommission(rule, 500000, 1).commissionPaise).toBe(50000 + 30000);
  });
});

describe('Booking State Machine', () => {
  it('allows valid forward lifecycle transitions', () => {
    expect(canTransitionBooking('draft', 'pending_payment')).toBe(true);
    expect(canTransitionBooking('pending_payment', 'matching')).toBe(true);
    expect(canTransitionBooking('matching', 'confirmed')).toBe(true);
    expect(canTransitionBooking('confirmed', 'en_route')).toBe(true);
    expect(canTransitionBooking('en_route', 'arrived')).toBe(true);
    expect(canTransitionBooking('arrived', 'in_progress')).toBe(true);
    expect(canTransitionBooking('in_progress', 'completed')).toBe(true);
    expect(canTransitionBooking('completed', 'rated')).toBe(true);
    expect(canTransitionBooking('rated', 'settled')).toBe(true);
  });

  it('rejects invalid transitions and role violations', () => {
    expect(canTransitionBooking('expired', 'confirmed')).toBe(false);
    expect(canTransitionBooking('refunded', 'matching')).toBe(false);
    expect(() => assertBookingTransition('matching', 'completed', 'customer')).toThrow();
    expect(() => assertBookingTransition('pending_payment', 'matching', 'customer')).toThrow();
    expect(() => assertBookingTransition('matching', 'confirmed', 'provider')).not.toThrow();
  });

  it('exposes live location only during en_route and in_progress', () => {
    expect(isLiveLocationAllowed('en_route')).toBe(true);
    expect(isLiveLocationAllowed('in_progress')).toBe(true);
    expect(isLiveLocationAllowed('confirmed')).toBe(false);
    expect(isLiveLocationAllowed('completed')).toBe(false);
  });

  it('maps steps properly for the timeline', () => {
    expect(getBookingStep('matching')).toBe(1);
    expect(getBookingStep('completed')).toBe(6);
  });
});

describe('Coupon Rules', () => {
  const coupon: CouponDoc = {
    id: 'c1',
    code: 'WELCOME50',
    description: '₹50 off',
    type: 'flat',
    value: 5000,
    minOrderPaise: 50000,
    serviceScope: [],
    validFrom: '2026-01-01T00:00:00.000Z',
    validTo: '2027-12-31T23:59:59.000Z',
    usesLeft: 100,
    totalUsesLimit: 100,
    perUserLimit: 1,
    fundingSource: 'platform',
    monthlyBudgetPaise: 100000,
    monthlySpentPaise: 0,
    active: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  it('validates case-insensitively and enforces minOrder, perUserLimit, scope, budget', () => {
    const ok = evaluateCoupon({
      coupon,
      code: ' welcome50 ',
      serviceId: 'plumb',
      subtotalPaise: 60000,
      userRedemptionCount: 0,
      nowIso: '2026-12-29T00:00:00.000Z',
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.discountPaise).toBe(5000);

    const lowOrder = evaluateCoupon({
      coupon,
      code: 'WELCOME50',
      serviceId: 'plumb',
      subtotalPaise: 19900,
      userRedemptionCount: 0,
      nowIso: '2026-12-29T00:00:00.000Z',
    });
    expect(lowOrder.ok).toBe(false);

    const used = evaluateCoupon({
      coupon,
      code: 'WELCOME50',
      serviceId: 'plumb',
      subtotalPaise: 60000,
      userRedemptionCount: 1,
      nowIso: '2026-12-29T00:00:00.000Z',
    });
    expect(used.ok).toBe(false);

    const overBudget = evaluateCoupon({
      coupon: { ...coupon, monthlySpentPaise: 98000 },
      code: 'WELCOME50',
      serviceId: 'plumb',
      subtotalPaise: 60000,
      userRedemptionCount: 0,
      nowIso: '2026-12-29T00:00:00.000Z',
    });
    expect(overBudget.ok).toBe(false);
  });

  it('caps percent coupons properly', () => {
    const pctCoupon: CouponDoc = {
      ...coupon,
      code: 'SAVE20',
      type: 'percent',
      value: 20,
      capPaise: 10000,
      monthlyBudgetPaise: 0,
    };
    const res = evaluateCoupon({
      coupon: pctCoupon,
      code: 'SAVE20',
      serviceId: 'deep',
      subtotalPaise: 250000,
      userRedemptionCount: 0,
      nowIso: '2026-12-29T00:00:00.000Z',
    });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.discountPaise).toBe(10000);
  });
});

describe('Refund Eligibility', () => {
  const windows = [
    { minHoursBefore: 6, refundPercent: 100, label: 'Free cancellation (6+ hours)' },
    { minHoursBefore: 2, refundPercent: 50, label: '50% refund (2–6 hours)' },
    { minHoursBefore: 0, refundPercent: 0, label: 'No refund under 2 hours' },
  ];

  it('selects matching cancellation window', () => {
    expect(
      calculateRefundEligibility(100000, '2027-01-02T10:00:00.000Z', '2027-01-02T02:00:00.000Z', windows).refundPaise
    ).toBe(100000);
    expect(
      calculateRefundEligibility(100000, '2027-01-02T10:00:00.000Z', '2027-01-02T07:00:00.000Z', windows).refundPaise
    ).toBe(50000);
    expect(
      calculateRefundEligibility(100000, '2027-01-02T10:00:00.000Z', '2027-01-02T09:00:00.000Z', windows).refundPaise
    ).toBe(0);
  });

  it('skips weekends when computing working days', () => {
    // 2027-01-01 is Friday; +7 working days = 2027-01-12 (Tuesday)
    expect(addWorkingDaysIso('2027-01-01T00:00:00.000Z', 7)).toBe('2027-01-12');
  });
});

describe('Security Filters, OTP Limits, Zone Matching, Formatting', () => {
  it('blocks phones, emails, and links in chat/notes', () => {
    expect(filterOffPlatformContent('Gate is blue').allowed).toBe(true);
    expect(filterOffPlatformContent('Call me on 9876543210').reasons).toContain('phone');
    expect(filterOffPlatformContent('Mail me test@example.com').reasons).toContain('email');
    expect(filterOffPlatformContent('Visit https://example.com').reasons).toContain('link');
  });

  it('enforces OTP rate limits and lockouts', () => {
    expect(
      checkOtpRequestLimits({
        phoneCountInHour: 3,
        ipCountInHour: 1,
        maxPerPhonePerHour: 3,
        maxPerIpPerHour: 10,
        nowIso: '2026-12-29T00:00:00.000Z',
      }).reason
    ).toBe('PHONE_LIMIT');

    expect(
      checkOtpRequestLimits({
        phoneCountInHour: 0,
        ipCountInHour: 0,
        maxPerPhonePerHour: 3,
        maxPerIpPerHour: 10,
        lockedUntilIso: '2026-12-29T00:30:00.000Z',
        nowIso: '2026-12-29T00:00:00.000Z',
      }).reason
    ).toBe('LOCKED');
  });

  it('matches points inside circular zones and computes distance', () => {
    const puttur: ZoneDoc = {
      id: 'puttur-central',
      name: 'Puttur Central',
      center: { lat: 12.7596, lng: 75.2022 },
      radiusM: 8000,
      activeCategories: ['fix', 'home', 'beauty'],
      active: true,
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    expect(isPointInZone({ lat: 12.76, lng: 75.205 }, puttur)).toBe(true);
    expect(findMatchingZone({ lat: 12.9141, lng: 74.856 }, [puttur])).toBeUndefined();
    expect(haversineDistanceM({ lat: 12.7596, lng: 75.2022 }, { lat: 12.76, lng: 75.205 })).toBeLessThan(500);
  });

  it('formats INR, paise, masked phone, and IST slots', () => {
    expect(inr(2500)).toBe('₹2,500');
    expect(paiseToInrString(19950)).toBe('₹199.50');
    expect(maskPhone('+919876543210')).toBe('+91 •••• •• 3210');
    expect(parseSlotStartIso('2027-01-02', '9 AM – 12 PM')).toBe('2027-01-02T03:30:00.000Z');
  });
});

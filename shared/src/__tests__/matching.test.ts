import { describe, it, expect } from 'vitest';
import { ProviderDoc, rankProvidersForBooking } from '../index';

const makeProvider = (overrides: Partial<ProviderDoc> = {}): ProviderDoc => ({
  uid: 'prov-1',
  name: 'Ravi Kumar',
  firstName: 'Ravi',
  phoneMasked: '+91 •••• •• 1111',
  categories: ['fix'],
  zones: ['puttur-central'],
  tier: 'silver',
  status: 'approved',
  rating: 4.5,
  ratingCount: 20,
  reliability: {
    onTimePercent: 96,
    noShowCount: 0,
    completedCount: 20,
    cancelledByProviderCount: 0,
  },
  onlineFlag: true,
  payoutHold: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

describe('Provider Matching Engine', () => {
  const bookingLocation = { lat: 12.7596, lng: 75.2022 };

  it('ranks higher-tier and closer online approved providers first', () => {
    const bronze = makeProvider({ uid: 'p-bronze', tier: 'bronze', rating: 4.2 });
    const gold = makeProvider({
      uid: 'p-gold',
      tier: 'gold',
      rating: 4.9,
      center: { lat: 12.76, lng: 75.203 },
    });
    const offline = makeProvider({ uid: 'p-off', tier: 'platinum', onlineFlag: false });
    const pending = makeProvider({ uid: 'p-pend', tier: 'platinum', status: 'pending_kyc' });

    const ranked = rankProvidersForBooking({
      providers: [bronze, gold, offline, pending],
      zoneId: 'puttur-central',
      category: 'fix',
      bookingLocation,
      maxRadiusM: 12000,
      excludedProviderIds: new Set(),
    });

    expect(ranked.map((r) => r.provider.uid)).toEqual(['p-gold', 'p-bronze']);
  });

  it('excludes providers who already declined or expired, and returns empty when none left', () => {
    const p1 = makeProvider({ uid: 'p1' });
    const p2 = makeProvider({ uid: 'p2', categories: ['home'] }); // wrong category

    const ranked = rankProvidersForBooking({
      providers: [p1, p2],
      zoneId: 'puttur-central',
      category: 'fix',
      bookingLocation,
      maxRadiusM: 12000,
      excludedProviderIds: new Set(['p1']),
    });

    expect(ranked).toEqual([]);
  });

  it('filters out providers outside their custom radius', () => {
    const far = makeProvider({
      uid: 'p-far',
      center: { lat: 12.9141, lng: 74.856 }, // Mangalore ~40km away
      customRadiusM: 8000,
    });

    const ranked = rankProvidersForBooking({
      providers: [far],
      zoneId: 'puttur-central',
      category: 'fix',
      bookingLocation,
      maxRadiusM: 12000,
      excludedProviderIds: new Set(),
    });

    expect(ranked).toEqual([]);
  });
});

import { GeoPointLike, ProviderDoc, ProviderTier } from './types';
import { haversineDistanceM } from './filters';

const TIER_WEIGHT: Record<ProviderTier, number> = {
  platinum: 40,
  gold: 30,
  silver: 20,
  bronze: 10,
};

export interface RankedProvider {
  provider: ProviderDoc;
  distanceM: number;
  score: number;
}

export interface MatchCandidatesInput {
  providers: readonly ProviderDoc[];
  zoneId: string;
  category: string;
  bookingLocation: GeoPointLike;
  maxRadiusM: number;
  excludedProviderIds: ReadonlySet<string>;
}

/**
 * Pure provider ranking & matching engine.
 * Filters approved, online providers covering the zone & category who have not
 * already declined/expired an offer for this booking, then ranks by tier,
 * rating, reliability, and proximity.
 */
export function rankProvidersForBooking(input: MatchCandidatesInput): RankedProvider[] {
  const {
    providers,
    zoneId,
    category,
    bookingLocation,
    maxRadiusM,
    excludedProviderIds,
  } = input;

  const ranked: RankedProvider[] = [];

  for (const p of providers) {
    if (p.status !== 'approved') continue;
    if (!p.onlineFlag) continue;
    if (excludedProviderIds.has(p.uid)) continue;
    if (!p.categories.includes(category)) continue;
    if (p.zones.length > 0 && !p.zones.includes(zoneId)) continue;

    const distanceM = p.center ? haversineDistanceM(p.center, bookingLocation) : 0;
    const effectiveRadius = p.customRadiusM && p.customRadiusM > 0 ? p.customRadiusM : maxRadiusM;
    if (p.center && distanceM > effectiveRadius) continue;

    const tierScore = TIER_WEIGHT[p.tier] ?? 10;
    const ratingScore = (p.rating || 4.0) * 10;
    const reliabilityScore = (p.reliability?.onTimePercent ?? 100) * 0.3 - (p.reliability?.noShowCount ?? 0) * 10;
    const distancePenalty = distanceM / 1000; // 1 point per km

    const score = tierScore + ratingScore + reliabilityScore - distancePenalty;
    ranked.push({ provider: p, distanceM: Math.round(distanceM), score });
  }

  return ranked.sort((a, b) => b.score - a.score);
}

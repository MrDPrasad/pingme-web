import { GeoPointLike, ProviderReliability, ProviderTier } from './types';
import { haversineDistanceM } from './filters';

export interface LocationPointWithTime extends GeoPointLike {
  at: string;
}

/**
 * Enforces section 9 throttling: send/write at most once every `minSeconds` (default 30s)
 * and only if the provider moved at least `minMoveM` (default 50m).
 */
export function shouldPublishLocationUpdate(
  last: LocationPointWithTime | null | undefined,
  next: LocationPointWithTime,
  minSeconds: number,
  minMoveM: number
): boolean {
  if (!last) return true;
  const elapsedSec = (new Date(next.at).getTime() - new Date(last.at).getTime()) / 1000;
  if (elapsedSec < minSeconds) return false;
  const movedM = haversineDistanceM({ lat: last.lat, lng: last.lng }, { lat: next.lat, lng: next.lng });
  return movedM >= minMoveM;
}

/**
 * Nightly provider tier grading rules.
 */
export function computeProviderTier(
  reliability: ProviderReliability,
  rating: number
): ProviderTier {
  const { completedCount, onTimePercent, noShowCount } = reliability;
  if (completedCount >= 75 && rating >= 4.8 && onTimePercent >= 98 && noShowCount === 0) {
    return 'platinum';
  }
  if (completedCount >= 30 && rating >= 4.6 && onTimePercent >= 95 && noShowCount === 0) {
    return 'gold';
  }
  if (completedCount >= 10 && rating >= 4.3 && onTimePercent >= 90 && noShowCount <= 1) {
    return 'silver';
  }
  return 'bronze';
}

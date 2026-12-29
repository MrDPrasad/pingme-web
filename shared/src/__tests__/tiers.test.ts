import { describe, it, expect } from 'vitest';
import { computeProviderTier, shouldPublishLocationUpdate } from '../index';

describe('Phase C Location Throttling & Tier Grading', () => {
  it('throttles location updates by minSeconds (30s) and minMoveM (50m)', () => {
    const base = { lat: 12.7596, lng: 75.2022, at: '2026-12-29T10:00:00.000Z' };

    expect(shouldPublishLocationUpdate(null, base, 30, 50)).toBe(true);

    // Too soon (10s) even if moved
    expect(
      shouldPublishLocationUpdate(
        base,
        { lat: 12.761, lng: 75.2022, at: '2026-12-29T10:00:10.000Z' },
        30,
        50
      )
    ).toBe(false);

    // Enough time (40s) but moved < 50m
    expect(
      shouldPublishLocationUpdate(
        base,
        { lat: 12.7597, lng: 75.2022, at: '2026-12-29T10:00:40.000Z' },
        30,
        50
      )
    ).toBe(false);

    // Enough time (40s) and moved > 50m
    expect(
      shouldPublishLocationUpdate(
        base,
        { lat: 12.7606, lng: 75.2022, at: '2026-12-29T10:00:40.000Z' },
        30,
        50
      )
    ).toBe(true);
  });

  it('grades provider tiers accurately from reliability and rating', () => {
    expect(
      computeProviderTier({ completedCount: 2, onTimePercent: 100, noShowCount: 0, cancelledByProviderCount: 0 }, 4.9)
    ).toBe('bronze');
    expect(
      computeProviderTier({ completedCount: 12, onTimePercent: 92, noShowCount: 0, cancelledByProviderCount: 0 }, 4.4)
    ).toBe('silver');
    expect(
      computeProviderTier({ completedCount: 35, onTimePercent: 96, noShowCount: 0, cancelledByProviderCount: 0 }, 4.7)
    ).toBe('gold');
    expect(
      computeProviderTier({ completedCount: 80, onTimePercent: 99, noShowCount: 0, cancelledByProviderCount: 0 }, 4.9)
    ).toBe('platinum');
  });
});

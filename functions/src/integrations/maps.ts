import { createHash } from 'node:crypto';
import { GeocacheDoc } from '@pingme/shared';
import { db } from '../firebase';
import { logSafe } from '../helpers';

function hashAddress(input: string): string {
  return createHash('sha256').update(input.trim().toLowerCase(), 'utf8').digest('hex').slice(0, 32);
}

export async function geocodeWithCache(params: {
  address?: string;
  lat?: number;
  lng?: number;
}): Promise<GeocacheDoc | null> {
  const key =
    params.address !== undefined
      ? `addr:${params.address}`
      : `ll:${params.lat?.toFixed(5)},${params.lng?.toFixed(5)}`;
  const hash = hashAddress(key);

  const cacheRef = db.collection('geocache').doc(hash);
  const cached = await cacheRef.get();
  if (cached.exists) {
    return cached.data() as GeocacheDoc;
  }

  // TODO(credential): Configure GOOGLE_MAPS_SERVER_API_KEY (restricted to Geocoding API).
  const apiKey = process.env.GOOGLE_MAPS_SERVER_API_KEY;
  if (!apiKey) {
    logSafe('geocache_miss_no_key', { mode: params.address ? 'forward' : 'reverse' });
    return null;
  }

  const qs =
    params.address !== undefined
      ? `address=${encodeURIComponent(params.address)}`
      : `latlng=${params.lat},${params.lng}`;

  const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?${qs}&key=${apiKey}`);
  if (!res.ok) {
    logSafe('geocode_http_error', { status: res.status });
    return null;
  }

  const data = (await res.json()) as {
    results?: Array<{
      formatted_address: string;
      place_id: string;
      geometry: { location: { lat: number; lng: number } };
    }>;
  };
  const top = data.results?.[0];
  if (!top) return null;

  const entry: GeocacheDoc = {
    hash,
    address: top.formatted_address,
    placeId: top.place_id,
    lat: top.geometry.location.lat,
    lng: top.geometry.location.lng,
    cachedAt: new Date().toISOString(),
  };

  await cacheRef.set(entry);

  // Track monthly usage counter for quota guard alerts
  const monthKey = new Date().toISOString().slice(0, 7);
  await db
    .doc(`usage_counters/maps_${monthKey}`)
    .set({ geocodes: (await db.doc(`usage_counters/maps_${monthKey}`).get()).data()?.geocodes + 1 || 1, updatedAt: new Date().toISOString() }, { merge: true });

  return entry;
}

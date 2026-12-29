import {
  AppConfig,
  BookingDoc,
  OfferDoc,
  ProviderDoc,
  paiseToInrString,
  rankProvidersForBooking,
} from '@pingme/shared';
import { db, messaging } from './firebase';
import { createInAppNotification, logSafe } from './helpers';

export async function dispatchNextOfferForBooking(
  booking: BookingDoc,
  config: AppConfig
): Promise<OfferDoc | null> {
  if (booking.status !== 'matching' || booking.providerId) return null;

  // Check if there is already an active pending offer
  const existingOffers = await db
    .collection('offers')
    .where('bookingId', '==', booking.id)
    .get();

  const nowMs = Date.now();
  const hasActivePending = existingOffers.docs.some((d) => {
    const o = d.data() as OfferDoc;
    return o.result === 'pending' && new Date(o.expiresAt).getTime() > nowMs;
  });
  if (hasActivePending) return null;

  const excludedProviderIds = new Set<string>(
    existingOffers.docs.map((d) => (d.data() as OfferDoc).providerId)
  );

  const provSnap = await db
    .collection('providers')
    .where('status', '==', 'approved')
    .where('onlineFlag', '==', true)
    .get();

  const candidates = provSnap.docs.map((d) => d.data() as ProviderDoc);
  const ranked = rankProvidersForBooking({
    providers: candidates,
    zoneId: booking.zoneId,
    category: booking.category,
    bookingLocation: {
      lat: booking.addressSnapshot.lat,
      lng: booking.addressSnapshot.lng,
    },
    maxRadiusM: config.matching.maxSearchRadiusM,
    excludedProviderIds,
  });

  const best = ranked[0];
  if (!best) {
    logSafe('matching_no_provider_available', { zoneId: booking.zoneId });
    return null;
  }

  const offerRef = db.collection('offers').doc();
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(nowMs + config.matching.offerTimeoutSeconds * 1000).toISOString();

  const offer: OfferDoc = {
    id: offerRef.id,
    bookingId: booking.id,
    providerId: best.provider.uid,
    sentAt: nowIso,
    expiresAt,
    result: 'pending',
  };

  await offerRef.set(offer);

  const payoutPaise = booking.providerPayoutPaise ?? booking.totalPaise;
  const fcmToken = (best.provider as ProviderDoc & { fcmToken?: string }).fcmToken;

  if (fcmToken) {
    try {
      await messaging.send({
        token: fcmToken,
        android: { priority: 'high' },
        webpush: {
          headers: { Urgency: 'high' },
        },
        data: {
          type: 'incoming_job_ring',
          offerId: offer.id,
          bookingId: booking.id,
          serviceName: booking.serviceName,
          date: booking.date,
          slot: booking.slot,
          area: booking.addressSnapshot.label || booking.zoneId,
          distanceKm: (best.distanceM / 1000).toFixed(1),
          payoutDisplay: paiseToInrString(payoutPaise),
          ringDurationSeconds: String(config.matching.ringDurationSeconds),
          expiresAt,
        },
      });
    } catch {
      logSafe('fcm_send_failed', { providerId: best.provider.uid });
    }
  }

  await createInAppNotification(best.provider.uid, {
    title: 'New job request',
    body: `${booking.serviceName} · ${booking.date} · ${booking.slot} (${paiseToInrString(payoutPaise)})`,
    type: 'offer',
    link: '/provider',
  });

  logSafe('offer_dispatched', { distanceM: best.distanceM });
  return offer;
}

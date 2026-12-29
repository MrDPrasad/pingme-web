import { onSchedule } from 'firebase-functions/v2/scheduler';
import { BookingDoc } from '@pingme/shared';
import { db } from './firebase';
import { DEFAULT_REGION, getAppConfig, logSafe } from './helpers';
import { dispatchNextOfferForBooking } from './matching';

// Automated matching tick: expires stale offers, dispatches to next ranked provider,
// and tracks bookings past the unfilled SLA.
export const matchingTick = onSchedule(
  {
    schedule: 'every 1 minutes',
    region: DEFAULT_REGION,
    timeoutSeconds: 60,
    retryCount: 2,
  },
  async () => {
    const config = await getAppConfig();
    const nowIso = new Date().toISOString();

    const expiredOffers = await db
      .collection('offers')
      .where('result', '==', 'pending')
      .where('expiresAt', '<=', nowIso)
      .limit(50)
      .get();

    if (!expiredOffers.empty) {
      const batch = db.batch();
      for (const doc of expiredOffers.docs) {
        batch.update(doc.ref, { result: 'expired', respondedAt: nowIso });
      }
      await batch.commit();
    }

    // Dispatch next offer for matching bookings that don't have an active pending offer
    const matchingBookings = await db
      .collection('bookings')
      .where('status', '==', 'matching')
      .limit(50)
      .get();

    let dispatched = 0;
    for (const bDoc of matchingBookings.docs) {
      const offer = await dispatchNextOfferForBooking(bDoc.data() as BookingDoc, config);
      if (offer) dispatched += 1;
    }

    const slaCutoff = new Date(Date.now() - config.matching.unfilledSlaMinutes * 60000).toISOString();
    const unfilled = await db
      .collection('bookings')
      .where('status', '==', 'matching')
      .where('matchingStartedAt', '<=', slaCutoff)
      .get();

    logSafe('matching_tick', {
      expiredOffers: expiredOffers.size,
      dispatched,
      unfilledCount: unfilled.size,
    });
  }
);

export const expireUnpaidBookings = onSchedule(
  {
    schedule: 'every 5 minutes',
    region: DEFAULT_REGION,
    timeoutSeconds: 60,
    retryCount: 2,
  },
  async () => {
    const config = await getAppConfig();
    const cutoff = new Date(Date.now() - config.matching.unpaidExpiryMinutes * 60000).toISOString();
    const stale = await db
      .collection('bookings')
      .where('status', '==', 'pending_payment')
      .where('createdAt', '<=', cutoff)
      .limit(100)
      .get();

    if (stale.empty) return;
    const nowIso = new Date().toISOString();
    const batch = db.batch();
    for (const doc of stale.docs) {
      batch.update(doc.ref, { status: 'expired', updatedAt: nowIso });
    }
    await batch.commit();
    logSafe('expired_unpaid_bookings', { count: stale.size });
  }
);

export const statsRollup = onSchedule(
  {
    schedule: 'every day 01:00',
    timeZone: 'Asia/Kolkata',
    region: DEFAULT_REGION,
    timeoutSeconds: 120,
    retryCount: 2,
  },
  async () => {
    const dateKey = new Date().toISOString().slice(0, 10);
    const [openTickets, unfilledQueue] = await Promise.all([
      db.collection('tickets').where('status', 'in', ['open', 'in_progress', 'escalated']).get(),
      db.collection('bookings').where('status', '==', 'matching').get(),
    ]);

    await db.doc(`stats_daily/${dateKey}`).set(
      {
        date: dateKey,
        openTickets: openTickets.size,
        unfilledQueueCount: unfilledQueue.size,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    logSafe('stats_rollup', { openTickets: openTickets.size, unfilledQueue: unfilledQueue.size });
  }
);

export const couponBudgetCheck = onSchedule(
  {
    schedule: 'every 1 hours',
    region: DEFAULT_REGION,
    timeoutSeconds: 60,
    retryCount: 2,
  },
  async () => {
    const active = await db.collection('coupons').where('active', '==', true).get();
    const batch = db.batch();
    let paused = 0;

    for (const doc of active.docs) {
      const d = doc.data() as { monthlyBudgetPaise: number; monthlySpentPaise: number };
      if (d.monthlyBudgetPaise > 0 && d.monthlySpentPaise >= d.monthlyBudgetPaise) {
        batch.update(doc.ref, { active: false, updatedAt: new Date().toISOString() });
        paused += 1;
      }
    }
    if (paused > 0) await batch.commit();
    logSafe('coupon_budget_check', { checked: active.size, paused });
  }
);

export const purgeRetention = onSchedule(
  {
    schedule: 'every day 03:00',
    timeZone: 'Asia/Kolkata',
    region: DEFAULT_REGION,
    timeoutSeconds: 300,
    retryCount: 1,
  },
  async () => {
    const config = await getAppConfig();
    const locCutoff = new Date(Date.now() - config.retention.locationDays * 86400000).toISOString();
    const staleLocs = await db.collection('locations').where('at', '<=', locCutoff).limit(200).get();
    if (!staleLocs.empty) {
      const batch = db.batch();
      staleLocs.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    logSafe('purge_retention', { locationsPurged: staleLocs.size });
  }
);

export const usageAlerts = onSchedule(
  {
    schedule: 'every 6 hours',
    region: DEFAULT_REGION,
    timeoutSeconds: 60,
    retryCount: 2,
  },
  async () => {
    const config = await getAppConfig();
    const monthKey = new Date().toISOString().slice(0, 7);
    const [mapsSnap, smsSnap] = await Promise.all([
      db.doc(`usage_counters/maps_${monthKey}`).get(),
      db.doc(`usage_counters/sms_${monthKey}`).get(),
    ]);

    const mapsCount = (mapsSnap.data()?.geocodes as number) ?? 0;
    const smsCount = (smsSnap.data()?.count as number) ?? 0;

    // Quota guard: disable Maps autocomplete/map flag automatically when threshold exceeded
    if (mapsCount >= config.alerts.mapsMonthlyQuotaThreshold && config.featureFlags.mapsEnabled) {
      await db.doc('config/app').update({
        'featureFlags.mapsEnabled': false,
        updatedAt: new Date().toISOString(),
        updatedBy: 'system:usageAlerts',
      });
    }

    logSafe('usage_alerts_checked', { mapsCount, smsCount });
  }
);

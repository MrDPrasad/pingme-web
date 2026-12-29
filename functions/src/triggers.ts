import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { BookingDoc, PaymentDoc } from '@pingme/shared';
import { db } from './firebase';
import { DEFAULT_REGION, createInAppNotification, getAppConfig, logSafe } from './helpers';
import { sendZohoEmail } from './integrations/zohoMail';
import { dispatchNextOfferForBooking } from './matching';

export const onBookingWrite = onDocumentWritten(
  {
    document: 'bookings/{bookingId}',
    region: DEFAULT_REGION,
    timeoutSeconds: 30,
  },
  async (event) => {
    const before = event.data?.before.data() as BookingDoc | undefined;
    const after = event.data?.after.data() as BookingDoc | undefined;
    if (!after) return;

    const statusChanged = before?.status !== after.status;
    if (!statusChanged) return;

    const nowIso = new Date().toISOString();
    const eventRef = db.collection(`bookings/${after.id}/events`).doc();
    await eventRef.set({
      id: eventRef.id,
      from: before?.status ?? null,
      to: after.status,
      actor: 'system',
      actorRole: 'system',
      at: nowIso,
    });

    // Increment daily counters
    const dateKey = nowIso.slice(0, 10);
    const statsRef = db.doc(`stats_daily/${dateKey}`);
    const statsSnap = await statsRef.get();
    const cur = statsSnap.data() ?? {};

    const patch: Record<string, number | string> = {
      date: dateKey,
      updatedAt: nowIso,
    };

    if (!before) {
      patch.bookingsCreated = ((cur.bookingsCreated as number) ?? 0) + 1;
    }
    if (after.status === 'completed') {
      patch.bookingsCompleted = ((cur.bookingsCompleted as number) ?? 0) + 1;
      patch.gmvPaise = ((cur.gmvPaise as number) ?? 0) + after.totalPaise;
      patch.commissionPaise = ((cur.commissionPaise as number) ?? 0) + (after.commissionPaise ?? 0);
    }
    if (after.status === 'cancelled') {
      patch.bookingsCancelled = ((cur.bookingsCancelled as number) ?? 0) + 1;
    }

    await statsRef.set(patch, { merge: true });

    await createInAppNotification(after.customerId, {
      title: `Booking ${after.status.replace('_', ' ')}`,
      body: `${after.serviceName} (${after.id}) is now ${after.status.replace('_', ' ')}.`,
      type: 'booking',
      link: `/bookings/${after.id}`,
    });

    if (after.status === 'matching') {
      const custSnap = await db.doc(`customers/${after.customerId}`).get();
      const email = custSnap.data()?.email as string | undefined;
      if (email) {
        await sendZohoEmail({
          to: email,
          subject: `PINGME booking received — ${after.id}`,
          text: `Your booking ${after.id} for ${after.serviceName} on ${after.date} (${after.slot}) is confirmed and we are matching a verified provider.`,
        });
      }
      try {
        const config = await getAppConfig();
        await dispatchNextOfferForBooking(after, config);
      } catch {
        logSafe('initial_offer_dispatch_deferred', { status: after.status });
      }
    }

    logSafe('booking_status_event', { from: before?.status ?? 'none', to: after.status });
  }
);

export const onPaymentCaptured = onDocumentWritten(
  {
    document: 'payments/{paymentId}',
    region: DEFAULT_REGION,
    timeoutSeconds: 30,
  },
  async (event) => {
    const before = event.data?.before.data() as PaymentDoc | undefined;
    const after = event.data?.after.data() as PaymentDoc | undefined;
    if (!after) return;
    if (before?.status === 'captured' || after.status !== 'captured') return;

    const bookingRef = db.doc(`bookings/${after.bookingId}`);
    const bSnap = await bookingRef.get();
    if (!bSnap.exists) return;

    const booking = bSnap.data() as BookingDoc;
    if (booking.status === 'pending_payment') {
      const nowIso = new Date().toISOString();
      await bookingRef.update({
        status: 'matching',
        matchingStartedAt: nowIso,
        updatedAt: nowIso,
      });
    }

    logSafe('payment_captured_trigger', { amountPaise: after.amountPaise });
  }
);

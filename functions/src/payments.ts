import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import {
  BookingDoc,
  PaymentDoc,
  assertBookingTransition,
  createPaymentOrderSchema,
  verifyPaymentSchema,
} from '@pingme/shared';
import { db } from './firebase';
import {
  BASE_CALLABLE_OPTIONS,
  DEFAULT_REGION,
  createInAppNotification,
  getAppConfig,
  logSafe,
  requireAuth,
} from './helpers';
import {
  createRazorpayOrder,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from './integrations/razorpay';

export const createPaymentOrder = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  const parsed = createPaymentOrderSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid payment order request.');
  }

  const config = await getAppConfig();
  if (!config.featureFlags.paymentsEnabled) {
    throw new HttpsError('unavailable', 'Payments are temporarily paused.');
  }

  const bookingRef = db.doc(`bookings/${parsed.data.bookingId}`);
  const bookingSnap = await bookingRef.get();
  if (!bookingSnap.exists) throw new HttpsError('not-found', 'Booking not found.');

  const booking = bookingSnap.data() as BookingDoc;
  if (booking.customerId !== ctx.uid) {
    throw new HttpsError('permission-denied', 'You can only pay for your own booking.');
  }
  if (booking.status !== 'pending_payment') {
    throw new HttpsError('failed-precondition', `Booking is in "${booking.status}" state and cannot be paid.`);
  }

  // Idempotency check
  const existingSnap = await db
    .collection('payments')
    .where('idempotencyKey', '==', parsed.data.idempotencyKey)
    .limit(1)
    .get();

  if (!existingSnap.empty) {
    const existing = existingSnap.docs[0].data() as PaymentDoc;
    return {
      paymentId: existing.id,
      razorpayOrderId: existing.razorpayOrderId,
      amountPaise: existing.amountPaise,
      currency: existing.currency,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? '',
    };
  }

  const order = await createRazorpayOrder({
    amountPaise: booking.totalPaise,
    receipt: booking.id,
    notes: {
      bookingId: booking.id,
      customerId: ctx.uid,
      idempotencyKey: parsed.data.idempotencyKey,
    },
  });

  const payRef = db.collection('payments').doc();
  const nowIso = new Date().toISOString();
  const paymentDoc: PaymentDoc = {
    id: payRef.id,
    bookingId: booking.id,
    customerId: ctx.uid,
    idempotencyKey: parsed.data.idempotencyKey,
    razorpayOrderId: order.id,
    amountPaise: booking.totalPaise,
    currency: 'INR',
    status: 'created',
    webhookIds: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await Promise.all([
    payRef.set(paymentDoc),
    bookingRef.update({ paymentId: payRef.id, razorpayOrderId: order.id, updatedAt: nowIso }),
  ]);

  return {
    paymentId: payRef.id,
    razorpayOrderId: order.id,
    amountPaise: booking.totalPaise,
    currency: 'INR',
    // TODO(credential): Populate NEXT_PUBLIC_RAZORPAY_KEY_ID for client Checkout.js
    keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? '',
  };
});

export const verifyPayment = onCall(BASE_CALLABLE_OPTIONS, async (request) => {
  const ctx = requireAuth(request);
  const parsed = verifyPaymentSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid payment verification payload.');
  }

  const valid = verifyRazorpayCheckoutSignature({
    orderId: parsed.data.razorpayOrderId,
    paymentId: parsed.data.razorpayPaymentId,
    signature: parsed.data.razorpaySignature,
  });

  if (!valid) {
    throw new HttpsError('permission-denied', 'Payment signature verification failed.');
  }

  const payQuery = await db
    .collection('payments')
    .where('razorpayOrderId', '==', parsed.data.razorpayOrderId)
    .limit(1)
    .get();

  if (payQuery.empty) {
    throw new HttpsError('not-found', 'Payment record not found.');
  }

  const payRef = payQuery.docs[0].ref;
  const payment = payQuery.docs[0].data() as PaymentDoc;
  if (payment.customerId !== ctx.uid) {
    throw new HttpsError('permission-denied', 'Payment does not belong to this user.');
  }

  const nowIso = new Date().toISOString();
  await payRef.update({
    razorpayPaymentId: parsed.data.razorpayPaymentId,
    status: 'captured',
    updatedAt: nowIso,
  });

  const bookingRef = db.doc(`bookings/${payment.bookingId}`);
  await db.runTransaction(async (tx) => {
    const bSnap = await tx.get(bookingRef);
    if (!bSnap.exists) return;
    const booking = bSnap.data() as BookingDoc;
    if (booking.status === 'pending_payment') {
      assertBookingTransition(booking.status, 'matching', 'system');
      tx.update(bookingRef, {
        status: 'matching',
        matchingStartedAt: nowIso,
        updatedAt: nowIso,
      });
    }
  });

  return { ok: true, bookingId: payment.bookingId, status: 'captured' };
});

export const razorpayWebhook = onRequest(
  {
    region: DEFAULT_REGION,
    timeoutSeconds: 30,
    memory: '256MiB',
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).send('Method Not Allowed');
      return;
    }

    const signature = String(req.headers['x-razorpay-signature'] ?? '');
    const eventId = String(req.headers['x-razorpay-event-id'] ?? '');
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body ?? {});

    if (!verifyRazorpayWebhookSignature({ rawBody, signature })) {
      logSafe('razorpay_webhook_invalid_signature', { hasEventId: Boolean(eventId) });
      res.status(400).json({ error: 'Invalid webhook signature' });
      return;
    }

    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: { entity?: { id?: string; order_id?: string; status?: string } };
        refund?: { entity?: { id?: string; payment_id?: string; status?: string } };
      };
    };

    const eventType = payload.event ?? 'unknown';
    const orderId = payload.payload?.payment?.entity?.order_id;
    const rzPaymentId = payload.payload?.payment?.entity?.id;

    if (eventType === 'payment.captured' && orderId) {
      const snap = await db.collection('payments').where('razorpayOrderId', '==', orderId).limit(1).get();
      if (!snap.empty) {
        const payRef = snap.docs[0].ref;
        await db.runTransaction(async (tx) => {
          const cur = await tx.get(payRef);
          const data = cur.data() as PaymentDoc;
          if (eventId && data.webhookIds.includes(eventId)) {
            return; // Idempotent skip
          }
          const nextWebhookIds = eventId ? [...data.webhookIds, eventId] : data.webhookIds;
          tx.update(payRef, {
            status: 'captured',
            ...(rzPaymentId ? { razorpayPaymentId: rzPaymentId } : {}),
            webhookIds: nextWebhookIds,
            updatedAt: new Date().toISOString(),
          });

          const bRef = db.doc(`bookings/${data.bookingId}`);
          const bSnap = await tx.get(bRef);
          if (bSnap.exists && bSnap.data()?.status === 'pending_payment') {
            tx.update(bRef, {
              status: 'matching',
              matchingStartedAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            });
          }
        });
      }
    }

    if (eventType === 'payment.failed' && orderId) {
      const snap = await db.collection('payments').where('razorpayOrderId', '==', orderId).limit(1).get();
      if (!snap.empty) {
        const payRef = snap.docs[0].ref;
        const data = snap.docs[0].data() as PaymentDoc;
        if (!eventId || !data.webhookIds.includes(eventId)) {
          await payRef.update({
            status: 'failed',
            webhookIds: eventId ? [...data.webhookIds, eventId] : data.webhookIds,
            updatedAt: new Date().toISOString(),
          });
          await createInAppNotification(data.customerId, {
            title: 'Payment failed',
            body: `Payment for booking ${data.bookingId} failed. Please retry before the slot expires.`,
            type: 'payment',
            link: `/bookings/${data.bookingId}`,
          });
        }
      }
    }

    if (eventType === 'refund.processed' || eventType === 'refund.failed') {
      const rzRefundId = payload.payload?.refund?.entity?.id;
      if (rzRefundId) {
        const rSnap = await db.collection('refunds').where('razorpayRefundId', '==', rzRefundId).limit(1).get();
        if (!rSnap.empty) {
          await rSnap.docs[0].ref.update({
            status: eventType === 'refund.processed' ? 'processed' : 'failed',
            updatedAt: new Date().toISOString(),
          });
        }
      }
    }

    logSafe('razorpay_webhook_processed', { eventType });
    res.status(200).json({ ok: true });
  }
);

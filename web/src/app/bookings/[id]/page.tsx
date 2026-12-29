'use client';

import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  AppConfig,
  BOOKING_STATUS_LABELS,
  BookingDoc,
  LocationDoc,
  TIMELINE_STEPS,
  calculateRefundEligibility,
  getBookingStep,
  isLiveLocationAllowed,
  paiseToInrString,
} from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { callFn, fetchAppConfig, fetchBookingById } from '@/lib/repo';
import { PageHeader } from '@/components/PageHeader';
import { LiveProviderMap } from '@/components/LiveProviderMap';
import { Badge, ButtonLink, Card, Row, SectionTitle, btnPrimary, btnSecondary, fieldInput, fieldLabel } from '@/components/ui';

export default function BookingDetailPage({ params }: { params: { id: string } }) {
  const [loaded, setLoaded] = useState(false);
  const [booking, setBooking] = useState<BookingDoc | null>(null);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [refundRoute, setRefundRoute] = useState<'razorpay' | 'coupon'>('razorpay');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [liveLoc, setLiveLoc] = useState<LocationDoc | null>(null);

  useEffect(() => {
    Promise.all([fetchBookingById(params.id), fetchAppConfig()]).then(([b, cfg]) => {
      setBooking(b);
      setConfig(cfg);
      setLoaded(true);
    });
  }, [params.id]);

  useEffect(() => {
    const { db } = getFirebase();
    if (!db || !booking?.providerId || !isLiveLocationAllowed(booking.status)) {
      setLiveLoc(null);
      return;
    }
    return onSnapshot(doc(db, 'locations', booking.providerId), (snap) => {
      if (snap.exists()) setLiveLoc(snap.data() as LocationDoc);
    });
  }, [booking?.providerId, booking?.status]);

  if (!loaded) {
    return (
      <>
        <PageHeader title={params.id} />
        <main className="px-4 sm:px-6 pt-6" />
      </>
    );
  }

  if (!booking) {
    return (
      <>
        <PageHeader title={params.id} />
        <main className="px-4 sm:px-6 pt-8">
          <p className="text-[15px] text-neutral-500">Booking not found.</p>
        </main>
      </>
    );
  }

  const step = getBookingStep(booking.status);
  const isSolid = ['confirmed', 'completed', 'rated', 'settled'].includes(booking.status);
  const canCancel = ['pending_payment', 'matching', 'confirmed', 'en_route'].includes(booking.status);
  const refundPreview = config
    ? calculateRefundEligibility(
        booking.paymentId ? booking.totalPaise : 0,
        booking.slotStartIso,
        new Date().toISOString(),
        config.cancellation.windows
      )
    : null;

  async function confirmCancel() {
    if (!booking || cancelReason.trim().length < 3) {
      setMessage('Please provide a short reason to cancel.');
      return;
    }
    setBusy(true);
    try {
      await callFn('requestCancellation', {
        bookingId: booking.id,
        reason: cancelReason.trim(),
        preferredRefundRoute: refundRoute,
      });
      const updated = await fetchBookingById(booking.id);
      setBooking(updated);
      setShowCancel(false);
      setMessage('Booking cancelled.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title={booking.id} />
      <main className="px-4 sm:px-6 pt-5 pb-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-black">{booking.serviceName}</h2>
                <p className="mt-1 text-[13px] text-neutral-500">
                  {booking.date} · {booking.slot}
                </p>
                <p className="mt-1 text-[13px] text-neutral-500">{booking.addressSnapshot.text}</p>
              </div>
              <Badge solid={isSolid}>{BOOKING_STATUS_LABELS[booking.status] ?? booking.status}</Badge>
            </div>

            <div className="divide-y divide-neutral-100 border-b border-neutral-200">
              {booking.lines.map((line, i) => (
                <Row
                  key={`${line.serviceId}-${i}`}
                  label={line.qty > 1 ? `${line.name} × ${line.qty}` : line.name}
                  value={paiseToInrString(line.amountPaise)}
                />
              ))}
              {booking.discountPaise > 0 && (
                <Row label={`Coupon (${booking.couponCode ?? ''})`} value={`-${paiseToInrString(booking.discountPaise)}`} />
              )}
              <Row label="Total" value={paiseToInrString(booking.totalPaise)} strong />
            </div>

            {booking.providerSummary && (
              <Card className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[15px] font-semibold text-black">{booking.providerSummary.firstName}</p>
                    <p className="text-[13px] text-neutral-500">
                      Verified pro · Rating {booking.providerSummary.rating.toFixed(1)}
                    </p>
                  </div>
                  <ButtonLink href={`/chat/${booking.id}`} variant="secondary" className="!w-auto px-4">
                    Message
                  </ButtonLink>
                </div>
                {liveLoc && isLiveLocationAllowed(booking.status) && (
                  <LiveProviderMap
                    customerLat={booking.addressSnapshot.lat}
                    customerLng={booking.addressSnapshot.lng}
                    providerLat={liveLoc.lat}
                    providerLng={liveLoc.lng}
                    updatedAt={liveLoc.at}
                  />
                )}
              </Card>
            )}

            <div>
              <SectionTitle className="mt-2">Progress</SectionTitle>
              <div className="pl-1">
                {TIMELINE_STEPS.map((label, idx) => {
                  const stepNum = idx + 1;
                  const completed = ['completed', 'rated', 'settled'].includes(booking.status)
                    ? true
                    : stepNum < step;
                  const current =
                    !['completed', 'rated', 'settled', 'cancelled', 'expired'].includes(booking.status) &&
                    stepNum === step;
                  return (
                    <div key={label} className="relative flex gap-4 pb-6 last:pb-0">
                      {idx < TIMELINE_STEPS.length - 1 && (
                        <div className={`absolute left-[7px] top-4 bottom-0 w-px ${completed ? 'bg-black' : 'bg-neutral-200'}`} />
                      )}
                      <div className="relative z-10 mt-1 flex h-4 w-4 shrink-0 items-center justify-center">
                        {completed ? (
                          <span className="h-3 w-3 rounded-full bg-black" />
                        ) : current ? (
                          <span className="h-3.5 w-3.5 rounded-full border-2 border-black bg-white" />
                        ) : (
                          <span className="h-2.5 w-2.5 rounded-full bg-neutral-200" />
                        )}
                      </div>
                      <p className={`text-[15px] ${completed || current ? 'font-medium text-black' : 'text-neutral-400'}`}>
                        {label}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            {booking.paymentId && (
              <ButtonLink href={`/bookings/${booking.id}/receipt`} variant="secondary">
                View / print receipt
              </ButtonLink>
            )}

            {['completed', 'rated'].includes(booking.status) && (
              <ButtonLink href={`/rate/${booking.id}`} variant="primary">
                {booking.rating ? 'Edit rating' : 'Rate this service'}
              </ButtonLink>
            )}

            <ButtonLink href="/support" variant="secondary">
              Get help with this booking
            </ButtonLink>

            {canCancel && !showCancel && (
              <button
                type="button"
                onClick={() => setShowCancel(true)}
                className="mt-2 block min-h-[44px] w-full py-3 text-center text-[14px] font-medium text-black underline underline-offset-4"
              >
                Cancel booking
              </button>
            )}

            {showCancel && (
              <Card className="space-y-4 border-black">
                <h3 className="text-[15px] font-semibold text-black">Cancel booking</h3>
                {refundPreview && (
                  <div className="text-[13px] text-neutral-600 space-y-1">
                    <p>Policy: {refundPreview.appliedRuleLabel}</p>
                    <p className="font-semibold text-black">
                      Refund preview: {paiseToInrString(refundPreview.refundPaise)} ({refundPreview.refundPercent}%)
                    </p>
                  </div>
                )}
                {config?.cancellation.allowCouponRefundOption && (
                  <select
                    aria-label="Refund method"
                    value={refundRoute}
                    onChange={(e) => setRefundRoute(e.target.value as 'razorpay' | 'coupon')}
                    className={fieldInput}
                  >
                    <option value="razorpay">Refund to original payment ({config.cancellation.standardRefundWorkingDays} working days)</option>
                    <option value="coupon">Instant PINGME coupon</option>
                  </select>
                )}
                <div>
                  <label htmlFor="cancel-reason" className={fieldLabel}>Reason</label>
                  <input
                    id="cancel-reason"
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Change of plans"
                    className={fieldInput}
                  />
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setShowCancel(false)} className={btnSecondary}>
                    Keep booking
                  </button>
                  <button type="button" disabled={busy} onClick={confirmCancel} className={btnPrimary}>
                    Confirm cancel
                  </button>
                </div>
              </Card>
            )}

            {message && <p className="text-[13px] text-black">{message}</p>}
          </div>
        </div>
      </main>
    </>
  );
}

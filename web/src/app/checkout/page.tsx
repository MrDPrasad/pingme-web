'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { QuoteResult, paiseToInrString } from '@pingme/shared';
import { useAuth } from '@/lib/authContext';
import { BookingDraft, callFn, clearDraft, getDraft, getServerQuote } from '@/lib/repo';
import { PageHeader } from '@/components/PageHeader';
import { ButtonLink, Row, btnPrimary, btnSecondary, fieldInput, fieldLabel } from '@/components/ui';
import { useOnlineStatus } from '@/components/OfflineBanner';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user } = useAuth();
  const online = useOnlineStatus();

  const [loaded, setLoaded] = useState(false);
  const [draft, setDraftState] = useState<BookingDraft | null>(null);
  const [quote, setQuote] = useState<QuoteResult | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | undefined>(undefined);
  const [couponMessage, setCouponMessage] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [payError, setPayError] = useState('');

  useEffect(() => {
    const d = getDraft();
    setDraftState(d);
    if (d) {
      getServerQuote({
        serviceId: d.serviceId,
        qty: d.qty,
        addonIds: d.addonIds,
        date: d.date,
        slot: d.slot,
        zoneId: d.zoneId,
      })
        .then((q) => setQuote(q))
        .catch(() => setQuote(null))
        .finally(() => setLoaded(true));
    } else {
      setLoaded(true);
    }
  }, []);

  if (!loaded) {
    return (
      <>
        <PageHeader title="Checkout" />
        <main className="px-4 sm:px-6 pt-6" />
      </>
    );
  }

  if (!draft) {
    return (
      <>
        <PageHeader title="Checkout" />
        <main className="px-4 sm:px-6 pt-10 space-y-4">
          <p className="text-[15px] text-neutral-500">Nothing to check out yet.</p>
          <ButtonLink href="/" variant="secondary">Back to home</ButtonLink>
        </main>
      </>
    );
  }

  async function handleApplyCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !quote) return;
    setCouponMessage('');
    try {
      const res = await callFn<
        { code: string; serviceId: string; subtotalPaise: number },
        { ok: boolean; code?: string; discountPaise?: number; message: string }
      >('validateCoupon', {
        code: couponInput,
        serviceId: draft.serviceId,
        subtotalPaise: quote.subtotalPaise,
      });
      setCouponMessage(res.message);
      if (res.ok && res.code) {
        setAppliedCoupon(res.code);
        const refreshed = await getServerQuote({
          serviceId: draft.serviceId,
          qty: draft.qty,
          addonIds: draft.addonIds,
          date: draft.date,
          slot: draft.slot,
          zoneId: draft.zoneId,
          couponCode: res.code,
        });
        setQuote(refreshed);
      } else {
        setAppliedCoupon(undefined);
      }
    } catch (err) {
      setCouponMessage(err instanceof Error ? err.message : 'Unable to validate coupon.');
    }
  }

  async function handlePay() {
    if (!agreed || processing || !draft || !online) return;
    if (!user) {
      router.push('/login');
      return;
    }

    setProcessing(true);
    setPayError('');
    try {
      const booking = await callFn<Record<string, unknown>, { id: string; totalPaise: number }>(
        'createBooking',
        {
          serviceId: draft.serviceId,
          qty: draft.qty,
          addonIds: draft.addonIds,
          date: draft.date,
          slot: draft.slot,
          zoneId: draft.zoneId,
          addressId: draft.addressId,
          forProfileId: draft.forProfileId,
          notes: draft.notes,
          couponCode: appliedCoupon,
          agreedToTerms: true,
        }
      );

      const idempotencyKey = `pay_${booking.id}_${Date.now()}`;
      const order = await callFn<
        { bookingId: string; idempotencyKey: string },
        { paymentId: string; razorpayOrderId: string; amountPaise: number; currency: string; keyId: string }
      >('createPaymentOrder', { bookingId: booking.id, idempotencyKey });

      const loadedScript = await loadRazorpayScript();
      if (!loadedScript || !order.keyId || !window.Razorpay) {
        // TODO(credential): Set NEXT_PUBLIC_RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET for live Checkout.js modal.
        setPayError('Payment gateway is not configured with Razorpay keys yet. Booking saved as pending payment.');
        setProcessing(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'PINGME',
        description: `Booking ${booking.id}`,
        order_id: order.razorpayOrderId,
        theme: { color: '#000000' },
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await callFn('verifyPayment', {
              bookingId: booking.id,
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            });
            clearDraft();
            sessionStorage.setItem('pingme.lastBookingId', booking.id);
            router.push('/confirmed');
          } catch (err) {
            setPayError(err instanceof Error ? err.message : 'Payment verification failed.');
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: () => {
            setProcessing(false);
            setPayError('Payment cancelled. Your booking stays pending until paid.');
          },
        },
      });
      rzp.open();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Could not start checkout.');
      setProcessing(false);
    }
  }

  return (
    <>
      <PageHeader title="Checkout" />
      <main className="px-4 sm:px-6 pt-5 pb-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-2xl border border-neutral-200 p-4 space-y-1">
              <p className="text-[14px] font-medium text-black">
                {draft.date} · {draft.slot}
              </p>
              <p className="text-[13px] text-neutral-500">{draft.addressText}</p>
            </div>

            <form onSubmit={handleApplyCoupon}>
              <label htmlFor="coupon-input" className={fieldLabel}>Coupon code</label>
              <div className="flex gap-2">
                <input
                  id="coupon-input"
                  type="text"
                  placeholder="Enter code"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  className={fieldInput}
                />
                <button type="submit" disabled={!online} className={`${btnSecondary} !w-auto shrink-0 px-5`}>
                  Apply
                </button>
              </div>
              {couponMessage && <p className="mt-2 text-[13px] text-black">{couponMessage}</p>}
            </form>

            <p className="text-[13px] leading-relaxed text-neutral-500">
              Final total is verified on the server before payment. Any extra parts are billed separately with your approval.
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-neutral-200 p-5 space-y-4">
              {quote ? (
                <div className="divide-y divide-neutral-100 border-b border-neutral-200">
                  {quote.lines.map((line, i) => (
                    <Row
                      key={`${line.serviceId}-${i}`}
                      label={line.qty > 1 ? `${line.name} × ${line.qty}` : line.name}
                      value={paiseToInrString(line.amountPaise)}
                    />
                  ))}
                  {quote.surchargesPaise > 0 && (
                    <Row label="Surcharge" value={paiseToInrString(quote.surchargesPaise)} />
                  )}
                  {quote.discountPaise > 0 && (
                    <Row
                      label={`Coupon (${quote.appliedCouponCode})`}
                      value={`-${paiseToInrString(quote.discountPaise)}`}
                    />
                  )}
                  <Row label="Total" value={paiseToInrString(quote.totalPaise)} strong />
                </div>
              ) : (
                <p className="text-[13px] text-neutral-500">Server quote unavailable. Connect Firebase to calculate total.</p>
              )}

              <label htmlFor="checkout-agree" className="flex min-h-[44px] cursor-pointer items-start gap-3">
                <input
                  id="checkout-agree"
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-black"
                />
                <span className="text-[13px] text-black">
                  I agree to the terms, privacy policy and cancellation policy.
                </span>
              </label>

              {payError && <p className="text-[13px] text-black">{payError}</p>}

              <button
                type="button"
                disabled={!agreed || processing || !online || !quote}
                onClick={handlePay}
                className={btnPrimary}
              >
                {processing ? 'Processing…' : quote ? `Pay ${paiseToInrString(quote.totalPaise)}` : 'Pay'}
              </button>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getServiceById } from '@/lib/data';
import { buildLines, checkCoupon, inr } from '@/lib/pricing';
import { BookingDraft, addBooking, clearDraft, getDraft } from '@/lib/store';
import { PageHeader } from '@/components/PageHeader';
import { ButtonLink, Row, btnPrimary, btnSecondary, fieldInput, fieldLabel } from '@/components/ui';

export default function CheckoutPage() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraftState] = useState<BookingDraft | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponMessage, setCouponMessage] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    setDraftState(getDraft());
    setLoaded(true);
  }, []);

  if (!loaded) {
    return (
      <>
        <PageHeader title="Checkout" />
        <main className="px-5 pt-6" />
      </>
    );
  }

  const service = draft ? getServiceById(draft.serviceId) : undefined;

  if (!draft || !service) {
    return (
      <>
        <PageHeader title="Checkout" />
        <main className="px-5 pt-10 space-y-4">
          <p className="text-[15px] text-neutral-500">Nothing to check out yet.</p>
          <ButtonLink href="/" variant="secondary">
            Back to home
          </ButtonLink>
        </main>
      </>
    );
  }

  const lines = buildLines(draft.serviceId, draft.qty, draft.addonIds);
  const subtotal = lines.reduce((sum, l) => sum + l.amount, 0);
  const discount = appliedCoupon ? Math.min(appliedCoupon.discount, subtotal) : 0;
  const total = Math.max(0, subtotal - discount);

  function handleApplyCoupon(e: React.FormEvent) {
    e.preventDefault();
    const res = checkCoupon(couponInput, subtotal);
    setCouponMessage(res.message);
    if (res.ok) {
      setAppliedCoupon({ code: res.code, discount: res.discount });
    } else {
      setAppliedCoupon(null);
    }
  }

  function handlePay() {
    if (!agreed || processing || !draft || !service) return;
    setProcessing(true);

    // TODO(backend): Integrate Razorpay / payment gateway and create booking on server.
    setTimeout(() => {
      const id = `HH${Math.floor(1000 + Math.random() * 9000)}`;
      addBooking({
        id,
        serviceId: service.id,
        serviceName: service.name,
        date: draft.date,
        slot: draft.slot,
        addressText: draft.addressText,
        qty: draft.qty,
        addonIds: draft.addonIds,
        couponCode: appliedCoupon?.code,
        discount: discount > 0 ? discount : undefined,
        total,
        status: 'Matching',
        step: 1,
      });
      clearDraft();
      router.push('/confirmed');
    }, 700);
  }

  return (
    <>
      <PageHeader title="Checkout" />
      <main className="px-5 pt-5 pb-10">
        <div className="rounded-2xl border border-neutral-200 p-4 space-y-1">
          <p className="text-[14px] font-medium text-black">
            {draft.date} · {draft.slot}
          </p>
          <p className="text-[13px] text-neutral-500">{draft.addressText}</p>
        </div>

        <div className="mt-5 divide-y divide-neutral-100 border-b border-neutral-200">
          {lines.map((line, i) => (
            <Row
              key={`${line.name}-${i}`}
              label={line.qty > 1 ? `${line.name} × ${line.qty}` : line.name}
              value={inr(line.amount)}
            />
          ))}
          {appliedCoupon && discount > 0 && (
            <Row
              label={`Coupon (${appliedCoupon.code})`}
              value={`-${inr(discount)}`}
            />
          )}
          <Row label="Total" value={inr(total)} strong />
        </div>

        <form onSubmit={handleApplyCoupon} className="mt-6">
          <label htmlFor="coupon-input" className={fieldLabel}>
            Coupon code
          </label>
          <div className="flex gap-2">
            <input
              id="coupon-input"
              type="text"
              placeholder="WELCOME50"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
              className={fieldInput}
            />
            <button
              type="submit"
              className={`${btnSecondary} !w-auto shrink-0 px-5`}
            >
              Apply
            </button>
          </div>
          {couponMessage && (
            <p className="mt-2 text-[13px] text-black">{couponMessage}</p>
          )}
        </form>

        <p className="mt-6 text-[13px] leading-relaxed text-neutral-500">
          Pay now to confirm your slot. Any additional parts or extra work are
          settled after completion. Free cancellation up to 6 hours before the
          scheduled window.
        </p>

        <label
          htmlFor="checkout-agree"
          className="mt-5 flex min-h-[44px] cursor-pointer items-start gap-3"
        >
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

        <button
          type="button"
          disabled={!agreed || processing}
          onClick={handlePay}
          className={`${btnPrimary} mt-5`}
        >
          {processing ? 'Processing…' : `Pay ${inr(total)}`}
        </button>

        <p className="mt-3 text-center text-[12px] text-neutral-400">
          Payments are simulated in this build.
        </p>
      </main>
    </>
  );
}

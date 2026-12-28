'use client';

import { useState } from 'react';
import { COUPONS } from '@/lib/data';
import { checkCoupon } from '@/lib/pricing';
import {
  Badge,
  ButtonLink,
  Card,
  SectionTitle,
  btnSecondary,
  fieldInput,
  fieldLabel,
} from '@/components/ui';

export default function CouponsPage() {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');

  function handleCheck(e: React.FormEvent) {
    e.preventDefault();
    const res = checkCoupon(code, 500);
    setMessage(res.message);
  }

  return (
    <main className="px-5 pt-8 pb-6">
      <h1 className="text-2xl font-semibold tracking-tight text-black">
        Coupons
      </h1>

      <form onSubmit={handleCheck} className="mt-6">
        <label htmlFor="check-coupon-input" className={fieldLabel}>
          Check a coupon code
        </label>
        <div className="flex gap-2">
          <input
            id="check-coupon-input"
            type="text"
            placeholder="WELCOME50"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className={fieldInput}
          />
          <button
            type="submit"
            className={`${btnSecondary} !w-auto shrink-0 px-5`}
          >
            Check
          </button>
        </div>
        {message && (
          <p className="mt-2 text-[13px] text-black">{message}</p>
        )}
      </form>

      <SectionTitle>Available to you</SectionTitle>
      <div className="space-y-3">
        {COUPONS.map((coupon) => (
          <Card key={coupon.code}>
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-[15px] font-semibold text-black">
                {coupon.code}
              </p>
              <Badge solid>Active</Badge>
            </div>
            <p className="mt-2 text-[13px] text-neutral-500">
              {coupon.description}
            </p>
          </Card>
        ))}
      </div>

      <div className="mt-8">
        <ButtonLink href="/" variant="primary">
          Browse services
        </ButtonLink>
      </div>
    </main>
  );
}

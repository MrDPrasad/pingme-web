'use client';

import { useEffect, useState } from 'react';
import { CouponDoc, paiseToInrString } from '@pingme/shared';
import { fetchActiveCoupons } from '@/lib/repo';
import { Badge, ButtonLink, Card, SectionTitle } from '@/components/ui';

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<CouponDoc[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetchActiveCoupons().then((list) => {
      setCoupons(list);
      setLoaded(true);
    });
  }, []);

  return (
    <main className="px-4 sm:px-6 pt-8 pb-6 max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight text-black">Coupons</h1>

      <SectionTitle>Available to you</SectionTitle>
      {!loaded ? (
        <p className="text-[14px] text-neutral-500">Loading coupons…</p>
      ) : coupons.length === 0 ? (
        <p className="text-[14px] text-neutral-500">No active coupons right now.</p>
      ) : (
        <div className="space-y-3">
          {coupons.map((coupon) => (
            <Card key={coupon.id}>
              <div className="flex items-center justify-between gap-3">
                <p className="font-mono text-[15px] font-semibold text-black">{coupon.code}</p>
                <Badge solid>Active</Badge>
              </div>
              <p className="mt-2 text-[13px] text-neutral-500">{coupon.description}</p>
              <p className="mt-1 text-[12px] text-neutral-400">
                Min order {paiseToInrString(coupon.minOrderPaise)}
              </p>
            </Card>
          ))}
        </div>
      )}

      <div className="mt-8 max-w-xs">
        <ButtonLink href="/" variant="primary">Browse services</ButtonLink>
      </div>
    </main>
  );
}

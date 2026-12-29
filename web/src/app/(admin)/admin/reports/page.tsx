'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { CouponDoc, TicketDoc, paiseToInrString } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { exportToCsv } from '@/lib/csv';
import { Card, btnSecondary } from '@/components/ui';

export default function AdminReportsPage() {
  const [tickets, setTickets] = useState<TicketDoc[]>([]);
  const [coupons, setCoupons] = useState<CouponDoc[]>([]);

  useEffect(() => {
    const { db } = getFirebase();
    if (!db) return;
    Promise.all([
      getDocs(query(collection(db, 'tickets'), limit(100))),
      getDocs(query(collection(db, 'coupons'), limit(50))),
    ]).then(([tSnap, cSnap]) => {
      setTickets(tSnap.docs.map((d) => d.data() as TicketDoc));
      setCoupons(cSnap.docs.map((d) => d.data() as CouponDoc));
    });
  }, []);

  const nowMs = Date.now();
  const breachedSla = tickets.filter(
    (t) => !['resolved', 'closed'].includes(t.status) && new Date(t.slaDueAt).getTime() < nowMs
  ).length;
  const totalCouponSpent = coupons.reduce((sum, c) => sum + (c.monthlySpentPaise ?? 0), 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-black">Reports & SLA</h1>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs text-neutral-500">Total tickets</p>
          <p className="mt-1 text-2xl font-semibold text-black">{tickets.length}</p>
        </Card>
        <Card>
          <p className="text-xs text-neutral-500">SLA breached (open)</p>
          <p className="mt-1 text-2xl font-semibold text-black">{breachedSla}</p>
        </Card>
        <Card>
          <p className="text-xs text-neutral-500">Coupon spend (monthly)</p>
          <p className="mt-1 text-2xl font-semibold text-black">{paiseToInrString(totalCouponSpent)}</p>
        </Card>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => exportToCsv('support-sla-report.csv', tickets as unknown as Array<Record<string, unknown>>)}
          className={`${btnSecondary} !w-auto px-5`}
        >
          Export Support SLA CSV
        </button>
        <button
          type="button"
          onClick={() => exportToCsv('coupon-cost-report.csv', coupons as unknown as Array<Record<string, unknown>>)}
          className={`${btnSecondary} !w-auto px-5`}
        >
          Export Coupon Cost CSV
        </button>
      </div>
    </div>
  );
}

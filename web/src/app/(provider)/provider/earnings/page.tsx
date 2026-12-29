'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { BookingDoc, paiseToInrString } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { useAuth } from '@/lib/authContext';
import { Card, SectionTitle } from '@/components/ui';

export default function ProviderEarningsPage() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<BookingDoc[]>([]);

  useEffect(() => {
    const { db } = getFirebase();
    if (!db || !user) return;
    getDocs(
      query(
        collection(db, 'bookings'),
        where('providerId', '==', user.uid),
        where('status', 'in', ['completed', 'rated', 'settled']),
        orderBy('date', 'desc'),
        limit(30)
      )
    ).then((snap) => setJobs(snap.docs.map((d) => d.data() as BookingDoc)));
  }, [user]);

  const totalNet = jobs.reduce((sum, j) => sum + (j.providerPayoutPaise ?? j.totalPaise), 0);

  return (
    <main className="px-4 sm:px-6 pt-6 pb-8 max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold text-black">Earnings & payouts</h1>
      <Card>
        <p className="text-xs text-neutral-500">Completed net payout</p>
        <p className="mt-1 text-3xl font-semibold text-black">{paiseToInrString(totalNet)}</p>
        <p className="mt-2 text-xs text-neutral-500">Payout schedule: Weekly UPI settlement every Monday.</p>
      </Card>

      <SectionTitle>Per-job statement</SectionTitle>
      {jobs.length === 0 ? (
        <p className="text-sm text-neutral-500">No completed jobs yet.</p>
      ) : (
        <div className="space-y-3">
          {jobs.map((j) => (
            <Card key={j.id} className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-black">{j.serviceName} ({j.id})</p>
                <p className="text-xs text-neutral-500">{j.date} · {j.slot}</p>
              </div>
              <p className="text-sm font-semibold text-black">
                {paiseToInrString(j.providerPayoutPaise ?? j.totalPaise)}
              </p>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}

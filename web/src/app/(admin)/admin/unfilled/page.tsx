'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { BookingDoc, ProviderDoc } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { Badge, Card, btnPrimary } from '@/components/ui';

export default function AdminUnfilledPage() {
  const [queue, setQueue] = useState<BookingDoc[]>([]);
  const [providers, setProviders] = useState<ProviderDoc[]>([]);
  const [msg, setMsg] = useState('');

  async function load() {
    const { db } = getFirebase();
    if (!db) return;
    const [qSnap, pSnap] = await Promise.all([
      getDocs(query(collection(db, 'bookings'), where('status', '==', 'matching'), orderBy('matchingStartedAt', 'asc'), limit(20))),
      getDocs(query(collection(db, 'providers'), where('status', '==', 'approved'), limit(50))),
    ]);
    setQueue(qSnap.docs.map((d) => d.data() as BookingDoc));
    setProviders(pSnap.docs.map((d) => d.data() as ProviderDoc));
  }

  useEffect(() => { load(); }, []);

  async function dispatch(bookingId: string, providerId: string) {
    try {
      await callFn('adminAssignBooking', { bookingId, providerId, reason: 'Unfilled queue one-click dispatch' });
      setMsg(`Dispatched ${bookingId} to ${providerId}.`);
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Dispatch failed.');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-black">Unfilled queue</h1>
        <p className="text-xs text-neutral-500">Bookings awaiting match — ranked providers ready for one-click dispatch.</p>
      </div>
      {msg && <p className="text-sm text-black">{msg}</p>}
      {queue.length === 0 ? (
        <Card><p className="text-sm text-neutral-500">Queue is clear.</p></Card>
      ) : (
        <div className="space-y-4">
          {queue.map((b) => {
            const matched = providers.filter((p) => p.zones.includes(b.zoneId) && p.categories.includes(b.category));
            return (
              <Card key={b.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-semibold text-black">{b.id} · {b.serviceName}</p>
                    <p className="text-xs text-neutral-500">{b.date} · {b.slot} · {b.zoneId}</p>
                  </div>
                  <Badge>Matching</Badge>
                </div>
                <div className="space-y-2 border-t border-neutral-100 pt-3">
                  {matched.length === 0 ? (
                    <p className="text-xs text-neutral-500">No approved providers match this zone and category yet.</p>
                  ) : (
                    matched.map((p) => (
                      <div key={p.uid} className="flex items-center justify-between gap-3">
                        <div className="text-sm">
                          <span className="font-medium text-black">{p.name || p.firstName}</span>{' '}
                          <span className="text-xs text-neutral-500">({p.tier} · {p.rating.toFixed(1)}★)</span>
                        </div>
                        <button type="button" onClick={() => dispatch(b.id, p.uid)} className={`${btnPrimary} !w-auto px-4 !py-2 text-xs`}>
                          Dispatch
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

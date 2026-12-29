'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { RefundDoc, paiseToInrString } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { Badge, Card, btnPrimary, btnSecondary } from '@/components/ui';

export default function AdminRefundsPage() {
  const [refunds, setRefunds] = useState<RefundDoc[]>([]);
  const [msg, setMsg] = useState('');

  async function load() {
    const { db } = getFirebase();
    if (!db) return;
    const snap = await getDocs(query(collection(db, 'refunds'), orderBy('createdAt', 'desc'), limit(20)));
    setRefunds(snap.docs.map((d) => d.data() as RefundDoc));
  }

  useEffect(() => { load(); }, []);

  async function decide(refundId: string, decision: 'approved' | 'rejected') {
    try {
      await callFn('adminApproveRefund', { refundId, decision, reason: `Admin ${decision}` });
      setMsg(`Refund ${decision}.`);
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Action failed.');
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-black">Refunds</h1>
      {msg && <p className="text-sm text-black">{msg}</p>}
      <div className="space-y-3">
        {refunds.length === 0 ? (
          <Card><p className="text-sm text-neutral-500">No refunds in queue.</p></Card>
        ) : (
          refunds.map((r) => (
            <Card key={r.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-sm font-semibold text-black">{r.bookingId} · {paiseToInrString(r.amountPaise)}</p>
                  <p className="text-xs text-neutral-500">Route: {r.route} · ETA: {r.expectedCompletionDate} · {r.reason}</p>
                </div>
                <Badge solid={r.status === 'processed'}>{r.status.replace('_', ' ')}</Badge>
              </div>
              {r.status === 'pending_approval' && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => decide(r.id, 'approved')} className={`${btnPrimary} !w-auto px-4 !py-2 text-xs`}>Approve</button>
                  <button type="button" onClick={() => decide(r.id, 'rejected')} className={`${btnSecondary} !w-auto px-4 !py-2 text-xs`}>Reject</button>
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

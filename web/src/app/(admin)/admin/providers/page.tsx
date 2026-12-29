'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { ProviderDoc } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { Badge, Card, btnPrimary, btnSecondary, fieldInput } from '@/components/ui';

export default function AdminProvidersPage() {
  const [providers, setProviders] = useState<ProviderDoc[]>([]);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');

  async function load() {
    const { db } = getFirebase();
    if (!db) return;
    const snap = await getDocs(query(collection(db, 'providers'), limit(30)));
    setProviders(snap.docs.map((d) => d.data() as ProviderDoc));
  }

  useEffect(() => { load(); }, []);

  async function review(providerId: string, action: 'approve' | 'reject' | 'suspend') {
    if (action !== 'approve' && !reason.trim()) {
      setMsg('Enter a reason before rejecting or suspending a provider.');
      return;
    }
    try {
      await callFn('adminReviewProvider', { providerId, action, reason: reason.trim() || undefined });
      setMsg(`Provider ${action}d.`);
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Action failed.');
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-black">Providers</h1>
      <input
        type="text"
        placeholder="Reason (required for reject / suspend)"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className={fieldInput}
      />
      {msg && <p className="text-sm text-black">{msg}</p>}
      <div className="space-y-3">
        {providers.length === 0 ? (
          <Card><p className="text-sm text-neutral-500">No providers found.</p></Card>
        ) : (
          providers.map((p) => (
            <Card key={p.uid} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-black">{p.name || p.firstName || p.uid}</p>
                  <p className="text-xs text-neutral-500">{p.phoneMasked} · {p.tier} · {p.rating.toFixed(1)}★ · {p.zones.join(', ') || 'No zones'}</p>
                </div>
                <Badge solid={p.status === 'approved'}>{p.status}</Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => review(p.uid, 'approve')} className={`${btnPrimary} !w-auto px-4 !py-2 text-xs`}>Approve</button>
                <button type="button" onClick={() => review(p.uid, 'reject')} className={`${btnSecondary} !w-auto px-4 !py-2 text-xs`}>Reject</button>
                <button type="button" onClick={() => review(p.uid, 'suspend')} className={`${btnSecondary} !w-auto px-4 !py-2 text-xs`}>Suspend</button>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

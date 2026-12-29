'use client';

import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { ProviderDoc } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { useAuth } from '@/lib/authContext';
import { Card, Row } from '@/components/ui';

export default function ProviderTierPage() {
  const { user } = useAuth();
  const [provider, setProvider] = useState<ProviderDoc | null>(null);

  useEffect(() => {
    const { db } = getFirebase();
    if (!db || !user) return;
    getDoc(doc(db, 'providers', user.uid)).then((snap) => {
      if (snap.exists()) setProvider(snap.data() as ProviderDoc);
    });
  }, [user]);

  return (
    <main className="px-4 sm:px-6 pt-6 pb-8 max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold text-black">Tier & reliability</h1>
      {!provider ? (
        <p className="text-sm text-neutral-500">Sign in as a provider to view your tier.</p>
      ) : (
        <>
          <Card className="divide-y divide-neutral-100">
            <Row label="Current tier" value={provider.tier.toUpperCase()} strong />
            <Row label="Rating" value={`${provider.rating.toFixed(1)} ★ (${provider.ratingCount})`} />
            <Row label="On-time %" value={`${provider.reliability.onTimePercent}%`} />
            <Row label="Completed jobs" value={String(provider.reliability.completedCount)} />
            <Row label="No-show count" value={String(provider.reliability.noShowCount)} />
          </Card>
          <Card className="space-y-2">
            <p className="text-sm font-semibold text-black">How to move up</p>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Silver: 10+ completed jobs, 4.3★+, 90%+ on-time. Gold: 30+ jobs, 4.6★+, 95%+ on-time, 0 no-shows. Platinum: 75+ jobs, 4.8★+, 98%+ on-time.
            </p>
          </Card>
        </>
      )}
    </main>
  );
}

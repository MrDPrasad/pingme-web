'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  BOOKING_STATUS_LABELS,
  BookingDoc,
  OfferDoc,
  ProviderDoc,
  getTodayIsoDate,
  paiseToInrString,
} from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { useAuth } from '@/lib/authContext';
import { callFn } from '@/lib/repo';
import { subscribeForegroundFcm } from '@/lib/fcm';
import { IncomingJobOverlay, IncomingOfferPayload } from '@/components/IncomingJobOverlay';
import { Badge, ButtonLink, Card, SectionTitle, Toggle } from '@/components/ui';

export default function ProviderDashboardPage() {
  const { user, loading } = useAuth();
  const [provider, setProvider] = useState<ProviderDoc | null>(null);
  const [jobs, setJobs] = useState<BookingDoc[]>([]);
  const [incomingOffer, setIncomingOffer] = useState<IncomingOfferPayload | null>(null);
  const [notifWarning, setNotifWarning] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifWarning(Notification.permission !== 'granted');
    }
  }, []);

  useEffect(() => {
    const { db } = getFirebase();
    if (!db || !user) return;

    getDoc(doc(db, 'providers', user.uid)).then((snap) => {
      if (snap.exists()) setProvider(snap.data() as ProviderDoc);
    });

    getDocs(
      query(
        collection(db, 'bookings'),
        where('providerId', '==', user.uid),
        orderBy('date', 'desc'),
        limit(20)
      )
    ).then((snap) => setJobs(snap.docs.map((d) => d.data() as BookingDoc)));

    const unsub = onSnapshot(
      query(
        collection(db, 'offers'),
        where('providerId', '==', user.uid),
        where('result', '==', 'pending'),
        limit(1)
      ),
      async (snap) => {
        if (snap.empty) {
          setIncomingOffer(null);
          return;
        }
        const offer = snap.docs[0].data() as OfferDoc;
        if (new Date(offer.expiresAt).getTime() <= Date.now()) {
          setIncomingOffer(null);
          return;
        }
        const bSnap = await getDoc(doc(db, 'bookings', offer.bookingId));
        const b = bSnap.exists() ? (bSnap.data() as BookingDoc) : null;
        setIncomingOffer({
          offerId: offer.id,
          bookingId: offer.bookingId,
          serviceName: b?.serviceName ?? 'New service booking',
          date: b?.date ?? '',
          slot: b?.slot ?? '',
          area: b?.addressSnapshot.label ?? b?.zoneId ?? 'Local zone',
          payoutDisplay: b ? paiseToInrString(b.providerPayoutPaise ?? b.totalPaise) : undefined,
          expiresAt: offer.expiresAt,
        });
      }
    );

    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let unsubFcm = () => {};
    subscribeForegroundFcm((data) => {
      if (data.type === 'incoming_job_ring' && data.offerId && data.bookingId) {
        setIncomingOffer({
          offerId: data.offerId,
          bookingId: data.bookingId,
          serviceName: data.serviceName || 'New booking',
          date: data.date || '',
          slot: data.slot || '',
          area: data.area || '',
          distanceKm: data.distanceKm,
          payoutDisplay: data.payoutDisplay,
          expiresAt: data.expiresAt || new Date(Date.now() + 300000).toISOString(),
          ringDurationSeconds: data.ringDurationSeconds ? Number(data.ringDurationSeconds) : 30,
        });
      }
    }).then((u) => {
      unsubFcm = u;
    });
    return () => unsubFcm();
  }, [user]);

  async function toggleOnline(next: boolean) {
    setMsg('');
    const granted = typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted';
    try {
      await callFn('providerToggleOnline', { online: next, notificationsGranted: granted });
      setProvider((prev) => (prev ? { ...prev, onlineFlag: next } : prev));
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to change online status.');
    }
  }

  async function handleOfferRespond(offerId: string, decision: 'accept' | 'decline') {
    try {
      const res = await callFn<{ offerId: string; decision: 'accept' | 'decline' }, { accepted: boolean; bookingId?: string }>(
        'providerRespondToOffer',
        { offerId, decision }
      );
      setIncomingOffer(null);
      if (res.accepted && res.bookingId) {
        setMsg(`Accepted booking ${res.bookingId}.`);
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to respond to offer.');
      setIncomingOffer(null);
    }
  }

  if (loading) return <main className="p-6 text-sm text-neutral-500">Loading…</main>;

  if (!user) {
    return (
      <main className="px-4 sm:px-6 pt-10 max-w-md mx-auto space-y-4">
        <h1 className="text-2xl font-semibold text-black">PINGME Pro</h1>
        <p className="text-sm text-neutral-500">Sign in with your provider mobile number to manage jobs.</p>
        <ButtonLink href="/provider/login" variant="primary">Provider sign in</ButtonLink>
      </main>
    );
  }

  const today = getTodayIsoDate();
  const todaysJobs = jobs.filter((j) => j.date === today);
  const completedEarnings = jobs
    .filter((j) => ['completed', 'rated', 'settled'].includes(j.status))
    .reduce((sum, j) => sum + (j.providerPayoutPaise ?? j.totalPaise), 0);

  return (
    <main className="px-4 sm:px-6 pt-6 pb-8 space-y-6">
      {incomingOffer && <IncomingJobOverlay offer={incomingOffer} onRespond={handleOfferRespond} />}

      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-black">
            {provider?.firstName ? `Hi, ${provider.firstName}` : 'Provider dashboard'}
          </h1>
          <p className="text-xs text-neutral-500">
            Status: {provider?.status ?? 'onboarding'} · Tier: {provider?.tier ?? 'bronze'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-black">
            {provider?.onlineFlag ? 'Online' : 'Offline'}
          </span>
          <Toggle
            checked={Boolean(provider?.onlineFlag)}
            onChange={toggleOnline}
            ariaLabel="Online availability"
          />
        </div>
      </div>

      {notifWarning && (
        <Card className="border-black flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-black">Notifications are off. Enable them so incoming job rings wake you.</p>
          <Link href="/provider/permissions" className="text-xs font-semibold underline underline-offset-4">
            Open checklist
          </Link>
        </Card>
      )}

      {provider && provider.status !== 'approved' && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-black">Complete onboarding & KYC</p>
            <p className="text-xs text-neutral-500">Current status: {provider.status}</p>
          </div>
          <ButtonLink href="/provider/onboarding" variant="secondary" className="!w-auto px-4">
            Open onboarding
          </ButtonLink>
        </Card>
      )}

      {msg && <p className="text-sm text-black">{msg}</p>}

      <div className="grid grid-cols-2 gap-3">
        <Card>
          <p className="text-xs text-neutral-500">Today&apos;s jobs</p>
          <p className="mt-1 text-2xl font-semibold text-black">{todaysJobs.length}</p>
        </Card>
        <Card>
          <p className="text-xs text-neutral-500">Total earnings</p>
          <p className="mt-1 text-2xl font-semibold text-black">{paiseToInrString(completedEarnings)}</p>
        </Card>
      </div>

      <SectionTitle>Assigned jobs</SectionTitle>
      {jobs.length === 0 ? (
        <p className="text-sm text-neutral-500">No jobs assigned yet. Stay online to receive incoming offers.</p>
      ) : (
        <div className="space-y-3">
          {jobs.map((j) => (
            <Link key={j.id} href={`/provider/jobs/${j.id}`} className="block">
              <Card className="hover-border flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-black truncate">{j.serviceName}</p>
                  <p className="mt-0.5 text-xs text-neutral-500 truncate">
                    {j.date} · {j.slot} · {j.addressSnapshot.text}
                  </p>
                </div>
                <Badge solid={['confirmed', 'en_route', 'in_progress'].includes(j.status)}>
                  {BOOKING_STATUS_LABELS[j.status]}
                </Badge>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { Navigation } from 'lucide-react';
import { BOOKING_STATUS_LABELS, BookingDoc, isLiveLocationAllowed, shouldPublishLocationUpdate } from '@pingme/shared';
import { callFn, fetchBookingById } from '@/lib/repo';
import { PageHeader } from '@/components/PageHeader';
import { Badge, ButtonLink, Card, btnPrimary, btnSecondary } from '@/components/ui';

async function compressImageToBlob(file: File): Promise<Blob> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => resolve(blob ?? file), 'image/jpeg', 0.78);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export default function ProviderActiveJobPage({ params }: { params: { id: string } }) {
  const [booking, setBooking] = useState<BookingDoc | null>(null);
  const [beforePaths, setBeforePaths] = useState<string[]>([]);
  const [afterPaths, setAfterPaths] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const lastLocRef = useRef<{ lat: number; lng: number; at: string } | null>(null);

  useEffect(() => {
    fetchBookingById(params.id).then(setBooking);
  }, [params.id]);

  // Phase C: share live location only while en_route or in_progress (throttled 30s / 50m)
  useEffect(() => {
    if (!booking || !isLiveLocationAllowed(booking.status)) return;
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const next = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          at: new Date().toISOString(),
        };
        if (!shouldPublishLocationUpdate(lastLocRef.current, next, 30, 50)) return;
        lastLocRef.current = next;
        callFn('providerUpdateLocation', { bookingId: booking.id, lat: next.lat, lng: next.lng }).catch(() => {});
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 15000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [booking]);

  async function uploadPhoto(stage: 'before' | 'after', file: File | undefined) {
    if (!file || !booking) return;
    setMsg(`Compressing and uploading ${stage} photo…`);
    try {
      const compressed = await compressImageToBlob(file);
      const { storagePath, uploadUrl } = await callFn<
        { bookingId: string; stage: string; contentType: string },
        { storagePath: string; uploadUrl: string }
      >('providerUploadJobPhoto', { bookingId: booking.id, stage, contentType: 'image/jpeg' });

      await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'image/jpeg' },
        body: compressed,
      });

      if (stage === 'before') setBeforePaths((p) => [...p, storagePath]);
      else setAfterPaths((p) => [...p, storagePath]);
      setMsg(`${stage} photo uploaded.`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Photo upload failed.');
    }
  }

  async function updateStatus(nextStatus: 'en_route' | 'arrived' | 'in_progress' | 'completed') {
    if (!booking) return;
    setBusy(true);
    setMsg('');
    try {
      await callFn('providerUpdateStatus', {
        bookingId: booking.id,
        nextStatus,
        ...(beforePaths.length ? { beforePhotoPaths: beforePaths } : {}),
        ...(afterPaths.length ? { afterPhotoPaths: afterPaths } : {}),
      });
      setBooking(await fetchBookingById(booking.id));
      setMsg(`Updated status to ${BOOKING_STATUS_LABELS[nextStatus]}.`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusy(false);
    }
  }

  if (!booking) {
    return (
      <>
        <PageHeader title="Active job" />
        <main className="p-6 text-sm text-neutral-500">Loading job…</main>
      </>
    );
  }

  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${booking.addressSnapshot.lat},${booking.addressSnapshot.lng}`;

  return (
    <>
      <PageHeader title={booking.id} />
      <main className="px-4 sm:px-6 pt-5 pb-10 max-w-2xl space-y-5">
        <Card className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-black">{booking.serviceName}</h2>
              <p className="text-xs text-neutral-500">{booking.date} · {booking.slot}</p>
            </div>
            <Badge solid>{BOOKING_STATUS_LABELS[booking.status]}</Badge>
          </div>
          <p className="text-sm text-black">{booking.addressSnapshot.text}</p>
          {booking.addressSnapshot.landmark && (
            <p className="text-xs text-neutral-500">Landmark: {booking.addressSnapshot.landmark}</p>
          )}
          {booking.notes && <p className="text-xs text-neutral-600">Note: {booking.notes}</p>}
        </Card>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`${btnSecondary} gap-2`}
          >
            <Navigation className="h-4 w-4" strokeWidth={1.8} />
            <span>Navigate in Maps</span>
          </a>
          <ButtonLink href={`/chat/${booking.id}`} variant="secondary">
            In-app chat
          </ButtonLink>
        </div>

        <Card className="space-y-3">
          <p className="text-sm font-semibold text-black">Job photos (compressed before upload)</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-neutral-700 space-y-1">
              <span>Before photo ({beforePaths.length})</span>
              <input type="file" accept="image/*" onChange={(e) => uploadPhoto('before', e.target.files?.[0])} className="block text-xs" />
            </label>
            <label className="text-xs font-medium text-neutral-700 space-y-1">
              <span>After photo ({afterPaths.length})</span>
              <input type="file" accept="image/*" onChange={(e) => uploadPhoto('after', e.target.files?.[0])} className="block text-xs" />
            </label>
          </div>
        </Card>

        {msg && <p className="text-sm text-black">{msg}</p>}

        <div className="space-y-3">
          {booking.status === 'confirmed' && (
            <button type="button" disabled={busy} onClick={() => updateStatus('en_route')} className={btnPrimary}>
              Start trip (On the way)
            </button>
          )}
          {booking.status === 'en_route' && (
            <button type="button" disabled={busy} onClick={() => updateStatus('arrived')} className={btnPrimary}>
              Mark arrived
            </button>
          )}
          {booking.status === 'arrived' && (
            <button type="button" disabled={busy} onClick={() => updateStatus('in_progress')} className={btnPrimary}>
              Start job
            </button>
          )}
          {booking.status === 'in_progress' && (
            <button type="button" disabled={busy} onClick={() => updateStatus('completed')} className={btnPrimary}>
              Complete job
            </button>
          )}
        </div>
      </main>
    </>
  );
}

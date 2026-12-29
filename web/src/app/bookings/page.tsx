'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BOOKING_STATUS_LABELS, BookingDoc, paiseToInrString } from '@pingme/shared';
import { useAuth } from '@/lib/authContext';
import { fetchCustomerBookings } from '@/lib/repo';
import { Badge, ButtonLink } from '@/components/ui';
import { SkeletonList } from '@/components/Skeleton';

export default function BookingsPage() {
  const { user, loading: authLoading } = useAuth();
  const [loaded, setLoaded] = useState(false);
  const [bookings, setBookings] = useState<BookingDoc[]>([]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoaded(true);
      return;
    }
    fetchCustomerBookings(user.uid).then((list) => {
      setBookings(list);
      setLoaded(true);
    });
  }, [user, authLoading]);

  return (
    <main className="px-4 sm:px-6 pt-8 pb-6">
      <h1 className="text-2xl font-semibold tracking-tight text-black">Bookings</h1>

      {!loaded ? (
        <div className="mt-6"><SkeletonList rows={3} /></div>
      ) : !user ? (
        <div className="mt-8 space-y-4 max-w-sm">
          <p className="text-[15px] text-neutral-500">Sign in to view and track your bookings.</p>
          <ButtonLink href="/login" variant="primary">Sign in</ButtonLink>
        </div>
      ) : bookings.length === 0 ? (
        <div className="mt-10 space-y-4 max-w-sm">
          <p className="text-[15px] text-neutral-500">No bookings yet.</p>
          <ButtonLink href="/" variant="primary">Browse services</ButtonLink>
        </div>
      ) : (
        <div className="mt-5 divide-y divide-neutral-100 border-t border-neutral-100">
          {bookings.map((b) => {
            const isSolid = ['confirmed', 'completed', 'rated', 'settled'].includes(b.status);
            return (
              <Link
                key={b.id}
                href={`/bookings/${b.id}`}
                className="flex min-h-[76px] items-center justify-between gap-4 py-4 hover-surface active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
              >
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-black truncate">{b.serviceName}</p>
                  <p className="mt-0.5 text-[13px] text-neutral-500 truncate">
                    {b.id} · {b.date} · {b.slot} · {paiseToInrString(b.totalPaise)}
                  </p>
                </div>
                <Badge solid={isSolid}>{BOOKING_STATUS_LABELS[b.status] ?? b.status}</Badge>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Booking } from '@/lib/data';
import { getBookings } from '@/lib/store';
import { Badge, ButtonLink } from '@/components/ui';

export default function BookingsPage() {
  const [loaded, setLoaded] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);

  useEffect(() => {
    setBookings(getBookings());
    setLoaded(true);
  }, []);

  return (
    <main className="px-5 pt-8 pb-6">
      <h1 className="text-2xl font-semibold tracking-tight text-black">
        Bookings
      </h1>

      {!loaded ? null : bookings.length === 0 ? (
        <div className="mt-10 space-y-4">
          <p className="text-[15px] text-neutral-500">No bookings yet.</p>
          <ButtonLink href="/" variant="primary">
            Browse services
          </ButtonLink>
        </div>
      ) : (
        <div className="mt-5 divide-y divide-neutral-100 border-t border-neutral-100">
          {bookings.map((b) => {
            const isSolid = b.status === 'Confirmed' || b.status === 'Completed';
            return (
              <Link
                key={b.id}
                href={`/bookings/${b.id}`}
                className="flex min-h-[72px] items-center justify-between gap-4 py-4 transition duration-150 active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
              >
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-black truncate">
                    {b.serviceName}
                  </p>
                  <p className="mt-0.5 text-[13px] text-neutral-500">
                    {b.id} · {b.date} · {b.slot}
                  </p>
                </div>
                <Badge solid={isSolid}>{b.status}</Badge>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}

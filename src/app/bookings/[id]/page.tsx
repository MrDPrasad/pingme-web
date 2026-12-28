'use client';

import { useEffect, useState } from 'react';
import { Booking } from '@/lib/data';
import { inr } from '@/lib/pricing';
import { getBooking, patchBooking } from '@/lib/store';
import { PageHeader } from '@/components/PageHeader';
import { Badge, ButtonLink, Row, SectionTitle } from '@/components/ui';

const TIMELINE_STEPS = [
  'Booking received',
  'Provider matched',
  'On the way',
  'In progress',
  'Completed',
];

export default function BookingDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const [loaded, setLoaded] = useState(false);
  const [booking, setBooking] = useState<Booking | undefined>(undefined);

  useEffect(() => {
    setBooking(getBooking(params.id));
    setLoaded(true);
  }, [params.id]);

  function handleCancel() {
    if (!booking) return;
    if (!window.confirm('Cancel this booking?')) return;
    // TODO(backend): Call backend cancellation endpoint and process refund if applicable.
    const updated = patchBooking(booking.id, { status: 'Cancelled' });
    if (updated) {
      setBooking(updated);
    }
  }

  if (!loaded) {
    return (
      <>
        <PageHeader title={params.id} />
        <main className="px-5 pt-6" />
      </>
    );
  }

  if (!booking) {
    return (
      <>
        <PageHeader title={params.id} />
        <main className="px-5 pt-8">
          <p className="text-[15px] text-neutral-500">Booking not found.</p>
        </main>
      </>
    );
  }

  const isSolid =
    booking.status === 'Confirmed' || booking.status === 'Completed';
  const canCancel =
    booking.status === 'Matching' || booking.status === 'Confirmed';

  return (
    <>
      <PageHeader title={booking.id} />
      <main className="px-5 pt-5 pb-10">
        <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-black">
              {booking.serviceName}
            </h2>
            <p className="mt-1 text-[13px] text-neutral-500">
              {booking.date} · {booking.slot}
            </p>
          </div>
          <Badge solid={isSolid}>{booking.status}</Badge>
        </div>

        <div className="mt-2 divide-y divide-neutral-100 border-b border-neutral-200">
          <Row label="Total" value={inr(booking.total)} />
          {booking.provider && <Row label="Provider" value={booking.provider} />}
        </div>

        {booking.provider && (
          <div className="mt-4">
            <ButtonLink href={`/chat/${booking.id}`} variant="secondary">
              Message provider
            </ButtonLink>
          </div>
        )}

        <SectionTitle>Progress</SectionTitle>
        <div className="pl-1">
          {TIMELINE_STEPS.map((label, idx) => {
            const stepNum = idx + 1;
            const completed =
              booking.status === 'Completed'
                ? true
                : stepNum < booking.step;
            const current =
              booking.status !== 'Completed' &&
              booking.status !== 'Cancelled' &&
              stepNum === booking.step;

            return (
              <div key={label} className="relative flex gap-4 pb-6 last:pb-0">
                {idx < TIMELINE_STEPS.length - 1 && (
                  <div
                    className={`absolute left-[7px] top-4 bottom-0 w-px ${
                      completed ? 'bg-black' : 'bg-neutral-200'
                    }`}
                  />
                )}
                <div className="relative z-10 mt-1 flex h-4 w-4 shrink-0 items-center justify-center">
                  {completed ? (
                    <span className="h-3 w-3 rounded-full bg-black" />
                  ) : current ? (
                    <span className="h-3.5 w-3.5 rounded-full border-2 border-black bg-white" />
                  ) : (
                    <span className="h-2.5 w-2.5 rounded-full bg-neutral-200" />
                  )}
                </div>
                <p
                  className={`text-[15px] ${
                    completed || current
                      ? 'font-medium text-black'
                      : 'text-neutral-400'
                  }`}
                >
                  {label}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-8 space-y-3">
          {booking.status === 'Completed' && (
            <ButtonLink href={`/rate/${booking.id}`} variant="primary">
              Rate this service
            </ButtonLink>
          )}

          <ButtonLink href="/support" variant="secondary">
            Get help with this booking
          </ButtonLink>

          {canCancel && (
            <button
              type="button"
              onClick={handleCancel}
              className="mt-2 block w-full py-3 text-center text-[14px] font-medium text-black underline underline-offset-4 transition duration-150 active:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black rounded-xl"
            >
              Cancel booking
            </button>
          )}
        </div>
      </main>
    </>
  );
}

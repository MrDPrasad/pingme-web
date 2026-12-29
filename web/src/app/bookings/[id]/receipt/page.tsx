'use client';

import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { BookingDoc, paiseToInrString } from '@pingme/shared';
import { fetchBookingById } from '@/lib/repo';
import { PageHeader } from '@/components/PageHeader';
import { Row, btnPrimary } from '@/components/ui';

export default function ReceiptPage({ params }: { params: { id: string } }) {
  const [booking, setBooking] = useState<BookingDoc | null>(null);

  useEffect(() => {
    fetchBookingById(params.id).then(setBooking);
  }, [params.id]);

  return (
    <>
      <PageHeader title="Receipt" />
      <main className="px-4 sm:px-6 py-8 max-w-xl mx-auto">
        {!booking ? (
          <p className="text-[14px] text-neutral-500">Loading receipt…</p>
        ) : (
          <div className="space-y-6 rounded-2xl border border-neutral-200 p-6">
            <div className="flex items-start justify-between border-b border-neutral-200 pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.25em] text-black">PINGME</p>
                <h2 className="mt-2 text-xl font-semibold text-black">Booking Receipt</h2>
              </div>
              <div className="text-right text-[13px] text-neutral-500">
                <p className="font-mono text-black font-semibold">{booking.id}</p>
                <p>{booking.date}</p>
              </div>
            </div>

            <div className="space-y-1 text-[14px]">
              <p className="font-medium text-black">{booking.serviceName}</p>
              <p className="text-neutral-500">{booking.slot}</p>
              <p className="text-neutral-500">{booking.addressSnapshot.text}</p>
            </div>

            <div className="divide-y divide-neutral-100 border-t border-b border-neutral-200">
              {booking.lines.map((line, i) => (
                <Row
                  key={`${line.serviceId}-${i}`}
                  label={line.qty > 1 ? `${line.name} × ${line.qty}` : line.name}
                  value={paiseToInrString(line.amountPaise)}
                />
              ))}
              {booking.discountPaise > 0 && (
                <Row label="Discount" value={`-${paiseToInrString(booking.discountPaise)}`} />
              )}
              <Row label="Total paid" value={paiseToInrString(booking.totalPaise)} strong />
            </div>

            <p className="text-[12px] text-neutral-500">
              Payment reference: {booking.razorpayOrderId ?? booking.paymentId ?? 'N/A'}
            </p>

            <button
              type="button"
              onClick={() => window.print()}
              className={`${btnPrimary} no-print gap-2`}
            >
              <Printer className="h-4 w-4" strokeWidth={1.8} />
              <span>Print / Save as PDF</span>
            </button>
          </div>
        )}
      </main>
    </>
  );
}

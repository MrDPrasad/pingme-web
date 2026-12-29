'use client';

import { useCallback, useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { BOOKING_STATUS_LABELS, BookingDoc, BookingStatus, paiseToInrString } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { exportToCsv } from '@/lib/csv';
import { Badge, Card, btnSecondary, fieldInput } from '@/components/ui';

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState<BookingDoc[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [assignProvId, setAssignProvId] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const { db } = getFirebase();
    if (!db) return;
    const base = collection(db, 'bookings');
    const q = statusFilter === 'all'
      ? query(base, orderBy('createdAt', 'desc'), limit(20))
      : query(base, where('status', '==', statusFilter), orderBy('date', 'desc'), limit(20));
    const snap = await getDocs(q);
    setBookings(snap.docs.map((d) => d.data() as BookingDoc));
  }, [statusFilter]);

  useEffect(() => { load(); }, [load]);

  async function assign(bookingId: string) {
    if (!assignProvId.trim()) {
      setMsg('Enter a provider UID in the box above first.');
      return;
    }
    try {
      await callFn('adminAssignBooking', { bookingId, providerId: assignProvId.trim(), reason: 'Manual admin dispatch' });
      setMsg(`Assigned ${assignProvId.trim()} to ${bookingId}.`);
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Assignment failed.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-black">Bookings</h1>
        <button type="button" onClick={() => exportToCsv('bookings.csv', bookings as unknown as Array<Record<string, unknown>>)} className={`${btnSecondary} !w-auto px-4`}>
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={fieldInput}>
          <option value="all">All statuses</option>
          {(Object.keys(BOOKING_STATUS_LABELS) as BookingStatus[]).map((st) => (
            <option key={st} value={st}>{BOOKING_STATUS_LABELS[st]}</option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Provider UID for quick manual assign"
          value={assignProvId}
          onChange={(e) => setAssignProvId(e.target.value)}
          className={fieldInput}
        />
      </div>

      {msg && <p className="text-sm text-black">{msg}</p>}

      <div className="space-y-3 md:hidden">
        {bookings.map((b) => (
          <Card key={b.id} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-sm font-semibold text-black">{b.id}</p>
              <Badge solid={['confirmed', 'completed'].includes(b.status)}>{BOOKING_STATUS_LABELS[b.status]}</Badge>
            </div>
            <p className="text-sm font-medium text-black">{b.serviceName}</p>
            <p className="text-xs text-neutral-500">{b.date} · {b.slot} · {paiseToInrString(b.totalPaise)}</p>
            <button type="button" onClick={() => assign(b.id)} className="text-xs font-medium underline underline-offset-4">
              Assign provider
            </button>
          </Card>
        ))}
      </div>

      <div className="hidden md:block overflow-x-auto rounded-2xl border border-neutral-200">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase text-neutral-500">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Service</th>
              <th className="px-4 py-3">Date & Slot</th>
              <th className="px-4 py-3">Zone</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Dispatch</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {bookings.map((b) => (
              <tr key={b.id}>
                <td className="px-4 py-3 font-mono font-medium text-black">{b.id}</td>
                <td className="px-4 py-3 text-black">{b.serviceName}</td>
                <td className="px-4 py-3 text-neutral-600">{b.date} · {b.slot}</td>
                <td className="px-4 py-3 text-neutral-600">{b.zoneId}</td>
                <td className="px-4 py-3 text-black">{paiseToInrString(b.totalPaise)}</td>
                <td className="px-4 py-3"><Badge solid={['confirmed', 'completed'].includes(b.status)}>{BOOKING_STATUS_LABELS[b.status]}</Badge></td>
                <td className="px-4 py-3 text-right">
                  <button type="button" onClick={() => assign(b.id)} className="text-xs font-medium underline underline-offset-4">Assign</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

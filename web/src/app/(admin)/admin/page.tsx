'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { StatsDailyDoc, paiseToInrString } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { exportToCsv } from '@/lib/csv';
import { Card, btnSecondary } from '@/components/ui';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<StatsDailyDoc[]>([]);
  const [days, setDays] = useState(14);

  useEffect(() => {
    const { db } = getFirebase();
    if (!db) return;
    getDocs(query(collection(db, 'stats_daily'), orderBy('date', 'desc'), limit(days)))
      .then((snap) => setStats(snap.docs.map((d) => d.data() as StatsDailyDoc).reverse()))
      .catch(() => setStats([]));
  }, [days]);

  const totals = stats.reduce(
    (acc, s) => ({
      bookings: acc.bookings + (s.bookingsCreated ?? 0),
      completed: acc.completed + (s.bookingsCompleted ?? 0),
      cancelled: acc.cancelled + (s.bookingsCancelled ?? 0),
      gmvPaise: acc.gmvPaise + (s.gmvPaise ?? 0),
      commissionPaise: acc.commissionPaise + (s.commissionPaise ?? 0),
      refundsPaise: acc.refundsPaise + (s.refundsPaise ?? 0),
      openTickets: s.openTickets ?? acc.openTickets,
      unfilled: s.unfilledQueueCount ?? acc.unfilled,
    }),
    { bookings: 0, completed: 0, cancelled: 0, gmvPaise: 0, commissionPaise: 0, refundsPaise: 0, openTickets: 0, unfilled: 0 }
  );

  const chartData = stats.map((s) => ({
    date: s.date.slice(5),
    bookings: s.bookingsCreated ?? 0,
    gmv: Math.round((s.gmvPaise ?? 0) / 100),
    commission: Math.round((s.commissionPaise ?? 0) / 100),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-black">Dashboard</h1>
          <p className="text-[13px] text-neutral-500">Aggregated from daily rollups (stats_daily).</p>
        </div>
        <div className="flex gap-2">
          <select
            aria-label="Date range"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3 text-sm"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </select>
          <button
            type="button"
            onClick={() => exportToCsv(`pingme-stats-${days}d.csv`, stats as unknown as Array<Record<string, unknown>>)}
            className={`${btnSecondary} !w-auto px-4`}
          >
            Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card><p className="text-xs text-neutral-500">Bookings</p><p className="mt-1 text-2xl font-semibold text-black">{totals.bookings}</p></Card>
        <Card><p className="text-xs text-neutral-500">GMV</p><p className="mt-1 text-2xl font-semibold text-black">{paiseToInrString(totals.gmvPaise)}</p></Card>
        <Card><p className="text-xs text-neutral-500">Commission</p><p className="mt-1 text-2xl font-semibold text-black">{paiseToInrString(totals.commissionPaise)}</p></Card>
        <Card><p className="text-xs text-neutral-500">Refunds</p><p className="mt-1 text-2xl font-semibold text-black">{paiseToInrString(totals.refundsPaise)}</p></Card>
        <Card><p className="text-xs text-neutral-500">Completed</p><p className="mt-1 text-2xl font-semibold text-black">{totals.completed}</p></Card>
        <Card><p className="text-xs text-neutral-500">Cancelled</p><p className="mt-1 text-2xl font-semibold text-black">{totals.cancelled}</p></Card>
        <Card><p className="text-xs text-neutral-500">Open tickets</p><p className="mt-1 text-2xl font-semibold text-black">{totals.openTickets}</p></Card>
        <Card><p className="text-xs text-neutral-500">Unfilled queue</p><p className="mt-1 text-2xl font-semibold text-black">{totals.unfilled}</p></Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card className="h-72">
          <p className="mb-3 text-sm font-semibold text-black">Daily GMV (₹)</p>
          <ResponsiveContainer width="100%" height="88%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Line type="monotone" dataKey="gmv" stroke="#000000" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card className="h-72">
          <p className="mb-3 text-sm font-semibold text-black">Daily Bookings</p>
          <ResponsiveContainer width="100%" height="88%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="bookings" fill="#000000" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}

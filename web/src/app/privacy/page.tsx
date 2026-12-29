'use client';

import { useState } from 'react';
import { callFn } from '@/lib/repo';
import { useAuth } from '@/lib/authContext';
import { PageHeader } from '@/components/PageHeader';
import { Toggle, btnSecondary } from '@/components/ui';

export default function PrivacyPage() {
  const { user } = useAuth();
  const [offers, setOffers] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  async function handleExport() {
    if (!user) {
      setStatusMsg('Sign in to export your data.');
      return;
    }
    try {
      const data = await callFn<undefined, Record<string, unknown>>('requestDataExport');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pingme-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg('Data export downloaded.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to export data.');
    }
  }

  async function handleDeletionRequest() {
    if (!user) {
      setStatusMsg('Sign in to submit an account deletion request.');
      return;
    }
    try {
      await callFn('requestDeletion');
      setStatusMsg('Request logged. Some records are kept for payments and tax as required by law.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to log deletion request.');
    }
  }

  return (
    <>
      <PageHeader title="Privacy and consent" />
      <main className="px-4 sm:px-6 pt-4 pb-8 max-w-2xl">
        <div className="divide-y divide-neutral-100 border-b border-neutral-200">
          <div className="flex min-h-[68px] items-center justify-between gap-4 py-4">
            <div>
              <p className="text-[15px] font-medium text-black">Booking messages</p>
              <p className="mt-0.5 text-[13px] text-neutral-500">Required for bookings</p>
            </div>
            <Toggle id="toggle-booking-messages" checked={true} disabled={true} ariaLabel="Booking messages" />
          </div>

          <div className="flex min-h-[68px] items-center justify-between gap-4 py-4">
            <div>
              <p className="text-[15px] font-medium text-black">Offers and coupons</p>
              <p className="mt-0.5 text-[13px] text-neutral-500">Optional promotional updates</p>
            </div>
            <Toggle id="toggle-offers" checked={offers} onChange={setOffers} ariaLabel="Offers and coupons" />
          </div>
        </div>

        <div className="mt-8 space-y-3">
          <button type="button" onClick={handleExport} className={btnSecondary}>
            Export my data (JSON)
          </button>
          <button type="button" onClick={handleDeletionRequest} className={btnSecondary}>
            Request account deletion
          </button>
          {statusMsg && <p className="pt-2 text-[13px] leading-relaxed text-black">{statusMsg}</p>}
        </div>
      </main>
    </>
  );
}

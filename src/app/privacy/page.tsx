'use client';

import { useEffect, useState } from 'react';
import { getConsent, setConsent } from '@/lib/store';
import { PageHeader } from '@/components/PageHeader';
import { Toggle, btnSecondary } from '@/components/ui';

export default function PrivacyPage() {
  const [loaded, setLoaded] = useState(false);
  const [offers, setOffers] = useState(false);
  const [deletionMsg, setDeletionMsg] = useState('');

  useEffect(() => {
    const c = getConsent();
    setOffers(Boolean(c.offers));
    setLoaded(true);
  }, []);

  function handleOffersChange(next: boolean) {
    setOffers(next);
    // TODO(backend): Sync marketing consent preference to user profile on server.
    setConsent({ offers: next });
  }

  function handleDeletionRequest() {
    // TODO(backend): Log account deletion request in backend compliance workflow.
    setDeletionMsg(
      'Request logged. Some records are kept for payments and tax as the law requires.'
    );
  }

  return (
    <>
      <PageHeader title="Privacy and consent" />
      <main className="px-5 pt-4 pb-8">
        <div className="divide-y divide-neutral-100 border-b border-neutral-200">
          <div className="flex min-h-[68px] items-center justify-between gap-4 py-4">
            <div>
              <p className="text-[15px] font-medium text-black">
                Booking messages
              </p>
              <p className="mt-0.5 text-[13px] text-neutral-500">
                Required for bookings
              </p>
            </div>
            <Toggle
              id="toggle-booking-messages"
              checked={true}
              disabled={true}
              ariaLabel="Booking messages"
            />
          </div>

          <div className="flex min-h-[68px] items-center justify-between gap-4 py-4">
            <div>
              <p className="text-[15px] font-medium text-black">
                Offers and coupons
              </p>
              <p className="mt-0.5 text-[13px] text-neutral-500">
                Occasional updates on discounts
              </p>
            </div>
            <Toggle
              id="toggle-offers"
              checked={loaded ? offers : false}
              onChange={handleOffersChange}
              ariaLabel="Offers and coupons"
            />
          </div>
        </div>

        <div className="mt-8">
          <button
            type="button"
            onClick={handleDeletionRequest}
            className={btnSecondary}
          >
            Request account deletion
          </button>
          {deletionMsg && (
            <p className="mt-3 text-[13px] leading-relaxed text-black">
              {deletionMsg}
            </p>
          )}
        </div>
      </main>
    </>
  );
}

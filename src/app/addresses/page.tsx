'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { ADDRESSES } from '@/lib/data';
import { PageHeader } from '@/components/PageHeader';
import { Card, btnSecondary } from '@/components/ui';

export default function AddressesPage() {
  const [selectedId, setSelectedId] = useState(ADDRESSES[0].id);

  return (
    <>
      <PageHeader title="Addresses" />
      <main className="px-5 pt-5 pb-8 space-y-4">
        {ADDRESSES.map((addr) => {
          const selected = addr.id === selectedId;
          return (
            <Card
              key={addr.id}
              onClick={() => setSelectedId(addr.id)}
              className={selected ? 'border-black' : ''}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[15px] font-semibold text-black">
                    {addr.label}
                  </p>
                  <p className="mt-1 text-[14px] text-black">{addr.text}</p>
                  <p className="mt-0.5 text-[13px] text-neutral-500">
                    {addr.landmark}
                  </p>
                </div>
                {selected && (
                  <Check className="h-5 w-5 shrink-0 text-black" strokeWidth={2} />
                )}
              </div>
            </Card>
          );
        })}

        {/* TODO(backend): Add address creation form and Maps/location integration. */}
        <button type="button" className={btnSecondary}>
          Add new address
        </button>
      </main>
    </>
  );
}

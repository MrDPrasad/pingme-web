'use client';

import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { AddressDoc, ZoneDoc } from '@pingme/shared';
import { useAuth } from '@/lib/authContext';
import {
  callFn,
  fetchAppConfig,
  fetchCustomerAddresses,
  fetchPublishedCatalogue,
  getDraft,
  setDraft,
  setSelectedZoneId,
} from '@/lib/repo';
import { PageHeader } from '@/components/PageHeader';
import { MapPinPicker } from '@/components/MapPinPicker';
import { Card, btnSecondary, fieldInput, fieldLabel } from '@/components/ui';

export default function AddressesPage() {
  const { user } = useAuth();
  const [addresses, setAddresses] = useState<AddressDoc[]>([]);
  const [zones, setZones] = useState<ZoneDoc[]>([]);
  const [mapsEnabled, setMapsEnabled] = useState(true);
  const [selectedId, setSelectedId] = useState('');
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('Home');
  const [message, setMessage] = useState('');

  useEffect(() => {
    Promise.all([
      fetchPublishedCatalogue(),
      fetchAppConfig(),
      user ? fetchCustomerAddresses(user.uid) : Promise.resolve([]),
    ]).then(([cat, cfg, addrs]) => {
      setZones(cat.zones);
      setMapsEnabled(cfg?.featureFlags.mapsEnabled ?? true);
      setAddresses(addrs);
      if (addrs[0]) setSelectedId(addrs[0].id);
    });
  }, [user]);

  function handleSelect(addr: AddressDoc) {
    setSelectedId(addr.id);
    setSelectedZoneId(addr.zoneId);
    const draft = getDraft();
    if (draft) {
      setDraft({ ...draft, addressId: addr.id, addressText: addr.text, zoneId: addr.zoneId });
    }
    setMessage(`${addr.label} selected.`);
  }

  async function handleSavePin(pin: {
    text: string;
    landmark: string;
    placeId: string;
    lat: number;
    lng: number;
    zoneId: string;
  }) {
    if (!user) {
      setMessage('Please sign in to save an address.');
      return;
    }
    try {
      const saved = await callFn<Record<string, unknown>, AddressDoc>('saveAddress', {
        label: label.trim() || 'Home',
        ...pin,
      });
      setAddresses((prev) => [saved, ...prev]);
      handleSelect(saved);
      setAdding(false);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to save address.');
    }
  }

  return (
    <>
      <PageHeader title="Addresses" />
      <main className="px-4 sm:px-6 pt-5 pb-8 space-y-4 max-w-2xl">
        {addresses.map((addr) => {
          const selected = addr.id === selectedId;
          return (
            <Card key={addr.id} onClick={() => handleSelect(addr)} className={selected ? 'border-black' : ''}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-black">{addr.label}</p>
                  <p className="mt-1 text-[14px] text-black">{addr.text}</p>
                  {addr.landmark && <p className="mt-0.5 text-[13px] text-neutral-500">{addr.landmark}</p>}
                </div>
                {selected && <Check className="h-5 w-5 shrink-0 text-black" strokeWidth={2} />}
              </div>
            </Card>
          );
        })}

        {message && <p className="text-[13px] text-black">{message}</p>}

        {adding ? (
          <div className="space-y-3">
            <div>
              <label htmlFor="addr-label" className={fieldLabel}>Label</label>
              <input
                id="addr-label"
                type="text"
                placeholder="Home, Work, Parents…"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className={fieldInput}
              />
            </div>
            <MapPinPicker zones={zones} mapsEnabled={mapsEnabled} onSelect={handleSavePin} />
            <button type="button" onClick={() => setAdding(false)} className={btnSecondary}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className={btnSecondary}>
            Add new address
          </button>
        )}
      </main>
    </>
  );
}

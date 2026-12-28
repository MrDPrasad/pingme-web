'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { ADDRESSES, SERVICES, SLOTS, getServiceById } from '@/lib/data';
import { inr, isMultipliableUnit } from '@/lib/pricing';
import { getDraft, setDraft } from '@/lib/store';
import { PageHeader } from '@/components/PageHeader';
import { btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function BookServicePage({
  params,
}: {
  params: { id: string };
}) {
  const router = useRouter();
  const service = getServiceById(params.id);

  const [ready, setReady] = useState(false);
  const [qty, setQty] = useState(1);
  const [date, setDate] = useState(getTomorrowIso);
  const [slot, setSlot] = useState(SLOTS[0]);
  const [addressId, setAddressId] = useState(ADDRESSES[0].id);
  const [addressText, setAddressText] = useState(ADDRESSES[0].text);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const saved = getDraft();
    if (saved && saved.serviceId === params.id) {
      setQty(saved.qty || 1);
      setDate(saved.date || getTomorrowIso());
      setSlot(saved.slot || SLOTS[0]);
      setAddressId(saved.addressId || ADDRESSES[0].id);
      setAddressText(saved.addressText || ADDRESSES[0].text);
      setAddonIds(Array.isArray(saved.addonIds) ? saved.addonIds : []);
    } else if (saved && saved.addressText) {
      setAddressId(saved.addressId);
      setAddressText(saved.addressText);
    }
    setReady(true);
  }, [params.id]);

  if (!service) {
    return (
      <>
        <PageHeader title="Book" />
        <main className="px-5 pt-8">
          <p className="text-[15px] text-neutral-500">Service not found.</p>
        </main>
      </>
    );
  }

  const showQty = isMultipliableUnit(service.unit);
  const beautyAddons =
    service.cat === 'beauty'
      ? SERVICES.filter((s) => s.cat === 'beauty' && s.addon && s.id !== service.id)
      : [];

  function saveCurrentDraft() {
    if (!service) return;
    setDraft({
      serviceId: service.id,
      qty: showQty ? Math.min(50, Math.max(1, qty)) : 1,
      date,
      slot,
      addressId,
      addressText,
      addonIds,
    });
  }

  function toggleAddon(id: string) {
    setAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleContinue(e: React.FormEvent) {
    e.preventDefault();
    const today = getTodayIso();
    if (!date || date < today) {
      setError('Please choose today or a future date.');
      return;
    }
    setError('');
    saveCurrentDraft();
    router.push('/checkout');
  }

  if (!ready) {
    return (
      <>
        <PageHeader title="Book" />
        <main className="px-5 pt-6" />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Book" />
      <main className="px-5 pt-5 pb-8">
        <div className="border-b border-neutral-200 pb-4">
          <h2 className="text-lg font-semibold text-black">{service.name}</h2>
          <p className="mt-0.5 text-[14px] text-neutral-500">
            {inr(service.price)} per {service.unit}
          </p>
        </div>

        <form onSubmit={handleContinue} className="mt-5 space-y-5" noValidate>
          {showQty && (
            <div>
              <label htmlFor="book-qty" className={fieldLabel}>
                Number of units ({service.unit})
              </label>
              <input
                id="book-qty"
                type="number"
                min={1}
                max={50}
                value={qty}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setQty(Number.isNaN(val) ? 1 : Math.min(50, Math.max(1, val)));
                }}
                className={fieldInput}
              />
            </div>
          )}

          <div>
            <label htmlFor="book-date" className={fieldLabel}>
              Date
            </label>
            <input
              id="book-date"
              type="date"
              min={getTodayIso()}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (error) setError('');
              }}
              className={fieldInput}
            />
          </div>

          <div>
            <label htmlFor="book-slot" className={fieldLabel}>
              Time window
            </label>
            <select
              id="book-slot"
              value={slot}
              onChange={(e) => setSlot(e.target.value)}
              className={fieldInput}
            >
              {SLOTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className={fieldLabel}>Address</span>
            <button
              type="button"
              onClick={() => {
                saveCurrentDraft();
                router.push('/addresses');
              }}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-4 text-left transition duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
            >
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-black">
                  {ADDRESSES.find((a) => a.id === addressId)?.label ?? 'Selected address'}
                </p>
                <p className="mt-0.5 text-[13px] text-neutral-500 truncate">
                  {addressText}
                </p>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-neutral-400" strokeWidth={1.6} />
            </button>
          </div>

          {beautyAddons.length > 0 && (
            <div>
              <span className={fieldLabel}>Add-ons</span>
              <div className="divide-y divide-neutral-100 rounded-2xl border border-neutral-200">
                {beautyAddons.map((addon) => {
                  const checked = addonIds.includes(addon.id);
                  return (
                    <label
                      key={addon.id}
                      htmlFor={`addon-${addon.id}`}
                      className="flex min-h-[56px] cursor-pointer items-center justify-between gap-3 p-4"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          id={`addon-${addon.id}`}
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAddon(addon.id)}
                          className="mt-1 h-4 w-4 accent-black"
                        />
                        <div className="min-w-0">
                          <p className="text-[15px] font-medium text-black">
                            {addon.name}
                          </p>
                          <p className="text-[13px] text-neutral-500">
                            {addon.desc}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[14px] font-medium text-black">
                        +{inr(addon.price)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {error && <p className="text-[13px] text-black">{error}</p>}

          <button type="submit" className={btnPrimary}>
            Continue
          </button>
        </form>
      </main>
    </>
  );
}

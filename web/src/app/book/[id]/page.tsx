'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import {
  AddressDoc,
  AppConfig,
  FamilyProfileDoc,
  QuoteResult,
  ServiceDoc,
  filterOffPlatformContent,
  getTodayIsoDate,
  isMultipliableUnit,
  paiseToInrString,
} from '@pingme/shared';
import { useAuth } from '@/lib/authContext';
import {
  callFn,
  fetchAppConfig,
  fetchCustomerAddresses,
  fetchFamilyProfiles,
  fetchPublishedCatalogue,
  getDraft,
  getSelectedZoneId,
  getServerQuote,
  setDraft,
} from '@/lib/repo';
import { PageHeader } from '@/components/PageHeader';
import { Row, btnPrimary, fieldInput, fieldLabel } from '@/components/ui';
import { useOnlineStatus } from '@/components/OfflineBanner';

function getTomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return getTodayIsoDate(d);
}

export default function BookServicePage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { user } = useAuth();
  const online = useOnlineStatus();

  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [service, setService] = useState<ServiceDoc | null>(null);
  const [beautyAddons, setBeautyAddons] = useState<ServiceDoc[]>([]);
  const [addresses, setAddresses] = useState<AddressDoc[]>([]);
  const [profiles, setProfiles] = useState<FamilyProfileDoc[]>([]);
  const [slots, setSlots] = useState<Array<{ slot: string; available: boolean }>>([]);

  const [qty, setQty] = useState(1);
  const [date, setDate] = useState(getTomorrowIso);
  const [slot, setSlot] = useState('');
  const [addressId, setAddressId] = useState('');
  const [addressText, setAddressText] = useState('');
  const [zoneId, setZoneId] = useState(getSelectedZoneId());
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [forProfileId, setForProfileId] = useState('');
  const [notes, setNotes] = useState('');
  const [quote, setQuote] = useState<QuoteResult | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      fetchPublishedCatalogue(),
      fetchAppConfig(),
      user ? fetchCustomerAddresses(user.uid) : Promise.resolve([]),
      user ? fetchFamilyProfiles(user.uid) : Promise.resolve([]),
    ]).then(([cat, cfg, addrs, profs]) => {
      setConfig(cfg);
      const svc = cat.services.find((s) => s.id === params.id) ?? null;
      setService(svc);
      if (svc && svc.category === 'beauty') {
        setBeautyAddons(cat.services.filter((s) => s.category === 'beauty' && s.isAddon && s.id !== svc.id));
      }
      setAddresses(addrs);
      setProfiles(profs);

      const saved = getDraft();
      if (saved && saved.serviceId === params.id) {
        setQty(saved.qty || svc?.minQty || 1);
        setDate(saved.date || getTomorrowIso());
        setSlot(saved.slot || cfg?.slots?.[0] || '');
        setAddressId(saved.addressId || addrs[0]?.id || '');
        setAddressText(saved.addressText || addrs[0]?.text || '');
        setZoneId(saved.zoneId || addrs[0]?.zoneId || getSelectedZoneId());
        setAddonIds(saved.addonIds ?? []);
        setForProfileId(saved.forProfileId ?? '');
        setNotes(saved.notes ?? '');
      } else {
        setQty(svc?.minQty ?? 1);
        setSlot(cfg?.slots?.[0] ?? '');
        if (addrs[0]) {
          setAddressId(addrs[0].id);
          setAddressText(addrs[0].text);
          setZoneId(addrs[0].zoneId);
        }
      }
      setReady(true);
    });
  }, [params.id, user]);

  useEffect(() => {
    if (!service || !date || !zoneId || !online) return;
    callFn<{ serviceId: string; zoneId: string; date: string }, { slots: Array<{ slot: string; available: boolean }> }>(
      'checkAvailability',
      { serviceId: service.id, zoneId, date }
    )
      .then((res) => {
        setSlots(res.slots);
        if (!slot && res.slots[0]) setSlot(res.slots[0].slot);
      })
      .catch(() => {
        if (config?.slots) {
          setSlots(config.slots.map((s) => ({ slot: s, available: true })));
        }
      });
  }, [service, date, zoneId, online, config, slot]);

  useEffect(() => {
    if (!service || !date || !slot || !zoneId || !online) return;
    const t = window.setTimeout(() => {
      getServerQuote({
        serviceId: service.id,
        qty,
        addonIds,
        date,
        slot,
        zoneId,
      })
        .then((q) => setQuote(q))
        .catch(() => setQuote(null));
    }, 200);
    return () => window.clearTimeout(t);
  }, [service, qty, addonIds, date, slot, zoneId, online]);

  if (!ready) {
    return (
      <>
        <PageHeader title="Book" />
        <main className="px-4 sm:px-6 pt-6 text-[14px] text-neutral-500">Loading…</main>
      </>
    );
  }

  if (!service) {
    return (
      <>
        <PageHeader title="Book" />
        <main className="px-4 sm:px-6 pt-8">
          <p className="text-[15px] text-neutral-500">Service not found.</p>
        </main>
      </>
    );
  }

  const showQty = isMultipliableUnit(service.unit);
  const maxNotes = config?.maxNotesLength ?? 300;

  function saveCurrentDraft() {
    if (!service) return;
    setDraft({
      serviceId: service.id,
      qty: showQty ? Math.min(service.maxQty, Math.max(service.minQty, qty)) : service.minQty,
      date,
      slot,
      addressId,
      addressText,
      zoneId,
      addonIds,
      forProfileId: forProfileId || undefined,
      notes: notes.trim() || undefined,
    });
  }

  function handleContinue(e: React.FormEvent) {
    e.preventDefault();
    if (!online) {
      setError('You are offline. Reconnect to continue booking.');
      return;
    }
    if (!date || date < getTodayIsoDate()) {
      setError('Please choose today or a future date.');
      return;
    }
    if (!slot) {
      setError('Please select a time slot.');
      return;
    }
    if (!addressId) {
      setError('Please choose or add a service address.');
      return;
    }
    if (notes && !filterOffPlatformContent(notes).allowed) {
      setError('Remove phone numbers, emails, or links from notes.');
      return;
    }
    setError('');
    saveCurrentDraft();
    router.push('/checkout');
  }

  return (
    <>
      <PageHeader title="Book" />
      <main className="px-4 sm:px-6 pt-5 pb-10">
        <form onSubmit={handleContinue} noValidate className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="border-b border-neutral-200 pb-4">
              <h2 className="text-lg font-semibold text-black">{service.name}</h2>
              <p className="mt-0.5 text-[14px] text-neutral-500">
                {paiseToInrString(service.basePricePaise)} per {service.unit}
              </p>
            </div>

            {showQty && (
              <div>
                <label htmlFor="book-qty" className={fieldLabel}>
                  Number of units ({service.unit}) — min {service.minQty}, max {service.maxQty}
                </label>
                <input
                  id="book-qty"
                  type="number"
                  min={service.minQty}
                  max={service.maxQty}
                  value={qty}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setQty(Number.isNaN(val) ? service.minQty : Math.min(service.maxQty, Math.max(service.minQty, val)));
                  }}
                  className={fieldInput}
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="book-date" className={fieldLabel}>Date</label>
                <input
                  id="book-date"
                  type="date"
                  min={getTodayIsoDate()}
                  value={date}
                  onChange={(e) => { setDate(e.target.value); setError(''); }}
                  className={fieldInput}
                />
              </div>

              <div>
                <label htmlFor="book-slot" className={fieldLabel}>Time window</label>
                <select
                  id="book-slot"
                  value={slot}
                  onChange={(e) => setSlot(e.target.value)}
                  className={fieldInput}
                >
                  {(slots.length > 0 ? slots : (config?.slots ?? []).map((s) => ({ slot: s, available: true }))).map((s) => (
                    <option key={s.slot} value={s.slot} disabled={!s.available}>
                      {s.slot}{s.available ? '' : ' (Full)'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className={fieldLabel}>Address</span>
              <button
                type="button"
                onClick={() => {
                  saveCurrentDraft();
                  router.push('/addresses');
                }}
                className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-4 text-left hover-border"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-black">
                    {addresses.find((a) => a.id === addressId)?.label ?? (addressText ? 'Selected address' : 'Add or select address')}
                  </p>
                  <p className="mt-0.5 text-[13px] text-neutral-500 truncate">
                    {addressText || 'Tap to select or confirm a pin on the map'}
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-neutral-400" strokeWidth={1.6} />
              </button>
            </div>

            {profiles.length > 0 && (
              <div>
                <label htmlFor="book-for" className={fieldLabel}>Who is this for? (optional)</label>
                <select
                  id="book-for"
                  value={forProfileId}
                  onChange={(e) => setForProfileId(e.target.value)}
                  className={fieldInput}
                >
                  <option value="">Myself</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.relation})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {beautyAddons.length > 0 && (
              <div>
                <span className={fieldLabel}>Add-ons</span>
                <div className="divide-y divide-neutral-100 rounded-2xl border border-neutral-200">
                  {beautyAddons.map((addon) => (
                    <label key={addon.id} htmlFor={`addon-${addon.id}`} className="flex min-h-[56px] cursor-pointer items-center justify-between gap-3 p-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          id={`addon-${addon.id}`}
                          type="checkbox"
                          checked={addonIds.includes(addon.id)}
                          onChange={() =>
                            setAddonIds((prev) => prev.includes(addon.id) ? prev.filter((id) => id !== addon.id) : [...prev, addon.id])
                          }
                          className="mt-1 h-4 w-4 accent-black"
                        />
                        <div className="min-w-0">
                          <p className="text-[15px] font-medium text-black">{addon.name}</p>
                          <p className="text-[13px] text-neutral-500">{addon.desc}</p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[14px] font-medium text-black">
                        +{paiseToInrString(addon.basePricePaise)}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label htmlFor="book-notes" className={fieldLabel}>
                Notes (optional, max {maxNotes} chars)
              </label>
              <textarea
                id="book-notes"
                rows={3}
                maxLength={maxNotes}
                placeholder="Any helpful entry or service note (no phone numbers or links)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={`${fieldInput} min-h-[88px] resize-none`}
              />
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-neutral-200 p-5 lg:sticky lg:top-24 space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-widest text-neutral-500">
                Price preview
              </h3>

              {quote ? (
                <div className="divide-y divide-neutral-100">
                  {quote.lines.map((line, idx) => (
                    <Row
                      key={`${line.serviceId}-${idx}`}
                      label={line.qty > 1 ? `${line.name} × ${line.qty}` : line.name}
                      value={paiseToInrString(line.amountPaise)}
                    />
                  ))}
                  {quote.surchargesPaise > 0 && (
                    <Row label="Seasonal surcharge" value={paiseToInrString(quote.surchargesPaise)} />
                  )}
                  <Row label="Estimated total" value={paiseToInrString(quote.totalPaise)} strong />
                </div>
              ) : (
                <p className="text-[13px] text-neutral-500">
                  Live quote comes from the server. Final total is confirmed at checkout.
                </p>
              )}

              {error && <p className="text-[13px] text-black">{error}</p>}

              <button type="submit" disabled={!online} className={btnPrimary}>
                Continue to checkout
              </button>
            </div>
          </div>
        </form>
      </main>
    </>
  );
}

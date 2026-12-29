'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { AvailabilityDoc } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { useAuth } from '@/lib/authContext';
import { callFn, fetchAppConfig } from '@/lib/repo';
import { Card, Toggle, btnPrimary } from '@/components/ui';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DEFAULT_SLOTS = ['9 AM – 12 PM', '12 PM – 4 PM', '4 PM – 8 PM'];

export default function ProviderAvailabilityPage() {
  const { user } = useAuth();
  const [slotOptions, setSlotOptions] = useState<string[]>(DEFAULT_SLOTS);
  const [days, setDays] = useState<AvailabilityDoc[]>(
    DAY_NAMES.map((_, i) => ({ weekday: i, enabled: i !== 0, slots: DEFAULT_SLOTS }))
  );
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchAppConfig().then((cfg) => {
      if (cfg?.slots?.length) setSlotOptions(cfg.slots);
    });
    const { db } = getFirebase();
    if (!db || !user) return;
    getDocs(collection(db, 'providers', user.uid, 'availability')).then((snap) => {
      if (snap.empty) return;
      const loaded = snap.docs.map((d) => d.data() as AvailabilityDoc);
      setDays((prev) => prev.map((d) => loaded.find((x) => x.weekday === d.weekday) ?? d));
    });
  }, [user]);

  async function save() {
    setBusy(true);
    setMsg('');
    try {
      await callFn('providerSaveAvailability', { days });
      setMsg('Weekly availability saved.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="px-4 sm:px-6 pt-6 pb-8 max-w-2xl space-y-5">
      <h1 className="text-2xl font-semibold text-black">Weekly availability</h1>
      <div className="space-y-3">
        {days.map((d) => (
          <Card key={d.weekday} className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-semibold text-black">{DAY_NAMES[d.weekday]}</span>
              <Toggle
                checked={d.enabled}
                ariaLabel={`Enable ${DAY_NAMES[d.weekday]}`}
                onChange={(enabled) =>
                  setDays((prev) => prev.map((x) => (x.weekday === d.weekday ? { ...x, enabled } : x)))
                }
              />
            </div>
            {d.enabled && (
              <div className="flex flex-wrap gap-2">
                {slotOptions.map((slot) => {
                  const active = d.slots.includes(slot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() =>
                        setDays((prev) =>
                          prev.map((x) =>
                            x.weekday === d.weekday
                              ? {
                                  ...x,
                                  slots: active ? x.slots.filter((s) => s !== slot) : [...x.slots, slot],
                                }
                              : x
                          )
                        )
                      }
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium ${
                        active ? 'border-black bg-black text-white' : 'border-neutral-300 text-black'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            )}
          </Card>
        ))}
      </div>
      {msg && <p className="text-sm text-black">{msg}</p>}
      <button type="button" disabled={busy} onClick={save} className={btnPrimary}>
        {busy ? 'Saving…' : 'Save schedule'}
      </button>
    </main>
  );
}

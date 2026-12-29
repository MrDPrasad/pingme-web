'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { PriceRuleDoc } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { Badge, Card, btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

export default function AdminPricingPage() {
  const [rules, setRules] = useState<PriceRuleDoc[]>([]);
  const [serviceId, setServiceId] = useState('');
  const [name, setName] = useState('');
  const [multiplier, setMultiplier] = useState('1');
  const [surchargePaise, setSurchargePaise] = useState('0');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [msg, setMsg] = useState('');

  async function load() {
    const { db } = getFirebase();
    if (!db) return;
    const snap = await getDocs(query(collection(db, 'priceRules'), orderBy('updatedAt', 'desc'), limit(50)));
    setRules(snap.docs.map((d) => d.data() as PriceRuleDoc));
  }

  useEffect(() => { load(); }, []);

  async function createDraft(e: React.FormEvent) {
    e.preventDefault();
    try {
      await callFn('adminSavePriceRuleDraft', {
        serviceId,
        name,
        seasonMultiplier: Number(multiplier),
        flatSurchargePaise: Number(surchargePaise),
        effectiveFrom: new Date(from).toISOString(),
        effectiveTo: new Date(to).toISOString(),
      });
      setMsg('Draft price rule saved.');
      setName('');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to save draft.');
    }
  }

  async function publish(ruleId: string) {
    try {
      await callFn('adminPublishPriceRule', { ruleId });
      setMsg('Price rule published. Existing bookings remain unchanged.');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Publish failed.');
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-black">Pricing rules</h1>
      <Card>
        <form onSubmit={createDraft} className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div><label className={fieldLabel}>Service ID</label><input className={fieldInput} value={serviceId} onChange={(e) => setServiceId(e.target.value)} required /></div>
          <div><label className={fieldLabel}>Rule name</label><input className={fieldInput} value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div><label className={fieldLabel}>Multiplier</label><input type="number" step="0.05" className={fieldInput} value={multiplier} onChange={(e) => setMultiplier(e.target.value)} /></div>
          <div><label className={fieldLabel}>Flat surcharge (paise)</label><input type="number" className={fieldInput} value={surchargePaise} onChange={(e) => setSurchargePaise(e.target.value)} /></div>
          <div><label className={fieldLabel}>Effective from</label><input type="date" className={fieldInput} value={from} onChange={(e) => setFrom(e.target.value)} required /></div>
          <div><label className={fieldLabel}>Effective to</label><input type="date" className={fieldInput} value={to} onChange={(e) => setTo(e.target.value)} required /></div>
          <div className="md:col-span-3"><button type="submit" className={`${btnPrimary} !w-auto px-5`}>Save draft</button></div>
        </form>
      </Card>

      {msg && <p className="text-sm text-black">{msg}</p>}

      <div className="space-y-3">
        {rules.map((r) => (
          <Card key={r.id} className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-black">{r.name} ({r.serviceId} · v{r.version})</p>
              <p className="text-xs text-neutral-500">
                Multiplier: {r.seasonMultiplier ?? 1} · Surcharge: {r.flatSurchargePaise ?? 0}p · {r.effectiveFrom.slice(0, 10)} → {r.effectiveTo.slice(0, 10)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge solid={r.status === 'published'}>{r.status}</Badge>
              {r.status === 'draft' && (
                <button type="button" onClick={() => publish(r.id)} className="text-xs font-medium underline underline-offset-4">
                  Publish
                </button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { CouponDoc, paiseToInrString } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { Badge, Card, btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<CouponDoc[]>([]);
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'flat' | 'percent'>('flat');
  const [value, setValue] = useState(5000);
  const [minOrderPaise, setMinOrderPaise] = useState(50000);
  const [budgetPaise, setBudgetPaise] = useState(500000);
  const [msg, setMsg] = useState('');

  async function load() {
    const { db } = getFirebase();
    if (!db) return;
    const snap = await getDocs(query(collection(db, 'coupons'), limit(50)));
    setCoupons(snap.docs.map((d) => d.data() as CouponDoc));
  }

  useEffect(() => { load(); }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await callFn('adminUpsertCoupon', {
        code,
        description,
        type,
        value: Number(value),
        minOrderPaise: Number(minOrderPaise),
        serviceScope: [],
        validFrom: new Date().toISOString(),
        validTo: new Date(Date.now() + 90 * 86400000).toISOString(),
        totalUsesLimit: 500,
        perUserLimit: 1,
        fundingSource: 'platform',
        monthlyBudgetPaise: Number(budgetPaise),
        active: true,
      });
      setCode('');
      setDescription('');
      setMsg('Coupon saved.');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to save coupon.');
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-black">Coupons</h1>
      <Card>
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div><label className={fieldLabel}>Code</label><input className={fieldInput} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required /></div>
          <div><label className={fieldLabel}>Description</label><input className={fieldInput} value={description} onChange={(e) => setDescription(e.target.value)} required /></div>
          <div><label className={fieldLabel}>Type</label><select className={fieldInput} value={type} onChange={(e) => setType(e.target.value as 'flat' | 'percent')}><option value="flat">Flat (paise)</option><option value="percent">Percent (%)</option></select></div>
          <div><label className={fieldLabel}>Value</label><input type="number" className={fieldInput} value={value} onChange={(e) => setValue(Number(e.target.value))} /></div>
          <div><label className={fieldLabel}>Min order (paise)</label><input type="number" className={fieldInput} value={minOrderPaise} onChange={(e) => setMinOrderPaise(Number(e.target.value))} /></div>
          <div><label className={fieldLabel}>Monthly budget (paise)</label><input type="number" className={fieldInput} value={budgetPaise} onChange={(e) => setBudgetPaise(Number(e.target.value))} /></div>
          <div className="md:col-span-3"><button type="submit" className={`${btnPrimary} !w-auto px-5`}>Save coupon</button></div>
        </form>
      </Card>
      {msg && <p className="text-sm text-black">{msg}</p>}
      <div className="space-y-3">
        {coupons.map((c) => (
          <Card key={c.id} className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono font-semibold text-black">{c.code}</p>
              <p className="text-xs text-neutral-500">
                {c.description} · Uses left: {c.usesLeft}/{c.totalUsesLimit} · Budget used: {paiseToInrString(c.monthlySpentPaise)} / {paiseToInrString(c.monthlyBudgetPaise)}
              </p>
            </div>
            <Badge solid={c.active}>{c.active ? 'Active' : 'Paused'}</Badge>
          </Card>
        ))}
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { CommissionRuleDoc, CommissionRuleType, computeCommission, paiseToInrString } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { Badge, Card, btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

export default function AdminCommissionPage() {
  const [rules, setRules] = useState<CommissionRuleDoc[]>([]);
  const [name, setName] = useState('');
  const [ruleType, setRuleType] = useState<CommissionRuleType>('banded_percent');
  const [percent, setPercent] = useState(15);
  const [baseUpTo, setBaseUpTo] = useState(300000);
  const [baseComm, setBaseComm] = useState(50000);
  const [samplePaise, setSamplePaise] = useState(500000);
  const [sampleQty, setSampleQty] = useState(1);
  const [msg, setMsg] = useState('');

  async function load() {
    const { db } = getFirebase();
    if (!db) return;
    const snap = await getDocs(query(collection(db, 'commissionRules'), limit(50)));
    setRules(snap.docs.map((d) => d.data() as CommissionRuleDoc));
  }

  useEffect(() => { load(); }, []);

  const previewRule: CommissionRuleDoc = {
    id: 'preview',
    name: name || 'Preview',
    ruleType,
    params: {
      flatAmountPaise: baseComm,
      perUnitPaise: baseComm,
      percent,
      minCommissionPaise: baseComm,
      baseUpToPaise: baseUpTo,
      baseCommissionPaise: baseComm,
      abovePercent: percent,
    },
    effectiveFrom: new Date().toISOString(),
    status: 'draft',
    version: 1,
    createdBy: 'preview',
    updatedAt: new Date().toISOString(),
  };

  const preview = computeCommission(previewRule, samplePaise, sampleQty);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      await callFn('adminUpsertCommissionRule', { ...previewRule, id: undefined, status: 'published' });
      setMsg('Commission rule saved (internal only).');
      setName('');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to save rule.');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-black">Commission rules</h1>
        <p className="text-xs text-neutral-500">Internal only — finance & super_admin access. Never shown to customers or providers.</p>
      </div>

      <Card>
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div><label className={fieldLabel}>Name</label><input className={fieldInput} value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div>
            <label className={fieldLabel}>Type</label>
            <select className={fieldInput} value={ruleType} onChange={(e) => setRuleType(e.target.value as CommissionRuleType)}>
              <option value="flat_booking">Flat per booking</option>
              <option value="per_person">Per person</option>
              <option value="per_saree">Per saree</option>
              <option value="per_piece">Per piece</option>
              <option value="percent_with_min">Percent with min</option>
              <option value="banded_percent">Banded percent</option>
            </select>
          </div>
          <div><label className={fieldLabel}>Percent (%)</label><input type="number" className={fieldInput} value={percent} onChange={(e) => setPercent(Number(e.target.value))} /></div>
          <div><label className={fieldLabel}>Base / flat / min (paise)</label><input type="number" className={fieldInput} value={baseComm} onChange={(e) => setBaseComm(Number(e.target.value))} /></div>
          <div><label className={fieldLabel}>Band threshold (paise)</label><input type="number" className={fieldInput} value={baseUpTo} onChange={(e) => setBaseUpTo(Number(e.target.value))} /></div>
          <div className="flex items-end"><button type="submit" className={btnPrimary}>Save rule</button></div>
        </form>

        <div className="mt-5 border-t border-neutral-200 pt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 text-sm">
          <div><label className={fieldLabel}>Sample gross (paise)</label><input type="number" className={fieldInput} value={samplePaise} onChange={(e) => setSamplePaise(Number(e.target.value))} /></div>
          <div><label className={fieldLabel}>Sample qty</label><input type="number" className={fieldInput} value={sampleQty} onChange={(e) => setSampleQty(Number(e.target.value))} /></div>
          <div className="flex flex-col justify-center">
            <p className="font-semibold text-black">Commission: {paiseToInrString(preview.commissionPaise)}</p>
            <p className="text-neutral-500">Provider payout: {paiseToInrString(preview.providerPayoutPaise)}</p>
          </div>
        </div>
      </Card>

      {msg && <p className="text-sm text-black">{msg}</p>}

      <div className="space-y-2">
        {rules.map((r) => (
          <Card key={r.id} className="flex items-center justify-between gap-3">
            <div>
              <p className="font-medium text-black">{r.name} · v{r.version}</p>
              <p className="text-xs text-neutral-500">{r.ruleType}</p>
            </div>
            <Badge solid={r.status === 'published'}>{r.status}</Badge>
          </Card>
        ))}
      </div>
    </div>
  );
}

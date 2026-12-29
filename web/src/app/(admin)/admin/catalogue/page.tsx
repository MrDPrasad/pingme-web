'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { ServiceDoc, paiseToInrString } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { exportToCsv } from '@/lib/csv';
import { Badge, Card, btnPrimary, btnSecondary, fieldInput, fieldLabel } from '@/components/ui';

export default function AdminCataloguePage() {
  const [services, setServices] = useState<ServiceDoc[]>([]);
  const [editing, setEditing] = useState<Partial<ServiceDoc> | null>(null);
  const [msg, setMsg] = useState('');

  async function load() {
    const { db } = getFirebase();
    if (!db) return;
    const snap = await getDocs(query(collection(db, 'services'), limit(100)));
    setServices(snap.docs.map((d) => d.data() as ServiceDoc));
  }

  useEffect(() => { load(); }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing?.id || !editing?.name) return;
    setMsg('');
    try {
      await callFn('adminUpsertService', {
        id: editing.id,
        category: editing.category ?? 'fix',
        name: editing.name,
        desc: editing.desc ?? '',
        details: editing.details ?? 'Standard service scope',
        unit: editing.unit ?? 'visit',
        basePricePaise: Number(editing.basePricePaise ?? 0),
        minQty: Number(editing.minQty ?? 1),
        maxQty: Number(editing.maxQty ?? 10),
        durationMinutes: Number(editing.durationMinutes ?? 60),
        requiredSkills: editing.requiredSkills ?? [],
        zones: editing.zones ?? [],
        isAddon: Boolean(editing.isAddon),
        popular: Boolean(editing.popular),
        published: Boolean(editing.published),
        archived: Boolean(editing.archived),
        image: editing.image ?? '/images/services/plumb.jpg',
      });
      setEditing(null);
      setMsg('Saved new service version.');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-black">Catalogue</h1>
        <div className="flex gap-2">
          <button type="button" onClick={() => exportToCsv('services.csv', services as unknown as Array<Record<string, unknown>>)} className={`${btnSecondary} !w-auto px-4`}>
            CSV
          </button>
          <button
            type="button"
            onClick={() => setEditing({ category: 'fix', unit: 'visit', minQty: 1, maxQty: 10, durationMinutes: 60, published: true, basePricePaise: 0 })}
            className={`${btnPrimary} !w-auto px-4`}
          >
            New service
          </button>
        </div>
      </div>

      {msg && <p className="text-sm text-black">{msg}</p>}

      {editing && (
        <Card>
          <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div><label className={fieldLabel}>ID (slug)</label><input className={fieldInput} value={editing.id ?? ''} onChange={(e) => setEditing({ ...editing, id: e.target.value })} required /></div>
            <div><label className={fieldLabel}>Name</label><input className={fieldInput} value={editing.name ?? ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required /></div>
            <div><label className={fieldLabel}>Category</label><input className={fieldInput} value={editing.category ?? 'fix'} onChange={(e) => setEditing({ ...editing, category: e.target.value })} /></div>
            <div><label className={fieldLabel}>Base price (paise)</label><input type="number" className={fieldInput} value={editing.basePricePaise ?? 0} onChange={(e) => setEditing({ ...editing, basePricePaise: Number(e.target.value) })} /></div>
            <div className="md:col-span-2"><label className={fieldLabel}>Description</label><input className={fieldInput} value={editing.desc ?? ''} onChange={(e) => setEditing({ ...editing, desc: e.target.value })} /></div>
            <div className="md:col-span-2 flex gap-2">
              <button type="submit" className={`${btnPrimary} !w-auto px-5`}>Save version</button>
              <button type="button" onClick={() => setEditing(null)} className={`${btnSecondary} !w-auto px-5`}>Cancel</button>
            </div>
          </form>
        </Card>
      )}

      {/* Cards on mobile */}
      <div className="space-y-3 md:hidden">
        {services.map((s) => (
          <Card key={s.id} onClick={() => setEditing(s)}>
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-black">{s.name}</p>
              <Badge solid={s.published}>{s.published ? 'Published' : 'Draft'}</Badge>
            </div>
            <p className="mt-1 text-xs text-neutral-500">{s.category} · v{s.version} · {paiseToInrString(s.basePricePaise)}</p>
          </Card>
        ))}
      </div>

      {/* Table on tablet/desktop */}
      <div className="hidden md:block overflow-x-auto rounded-2xl border border-neutral-200">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase text-neutral-500">
            <tr>
              <th className="px-4 py-3">Service</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Version</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {services.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3 font-medium text-black">{s.name}</td>
                <td className="px-4 py-3 text-neutral-600">{s.category}</td>
                <td className="px-4 py-3 text-black">{paiseToInrString(s.basePricePaise)}</td>
                <td className="px-4 py-3 text-neutral-600">v{s.version}</td>
                <td className="px-4 py-3"><Badge solid={s.published}>{s.published ? 'Published' : 'Draft'}</Badge></td>
                <td className="px-4 py-3 text-right">
                  <button type="button" onClick={() => setEditing(s)} className="text-xs font-medium underline underline-offset-4">
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { ContentDoc } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { Badge, Card, btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

export default function AdminContentPage() {
  const [items, setItems] = useState<ContentDoc[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<'customers' | 'providers' | 'all'>('customers');
  const [priority, setPriority] = useState(10);
  const [msg, setMsg] = useState('');

  async function load() {
    const { db } = getFirebase();
    if (!db) return;
    const snap = await getDocs(query(collection(db, 'content'), orderBy('priority', 'desc'), limit(20)));
    setItems(snap.docs.map((d) => d.data() as ContentDoc));
  }

  useEffect(() => { load(); }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      await callFn('adminSaveContent', {
        type: 'banner',
        title,
        body,
        audience,
        priority: Number(priority),
        startAt: new Date().toISOString(),
        endAt: new Date(Date.now() + 30 * 86400000).toISOString(),
        status: 'published',
      });
      setTitle('');
      setBody('');
      setMsg('Banner published.');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-black">Posts & content</h1>
      <Card>
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div><label className={fieldLabel}>Title</label><input className={fieldInput} value={title} onChange={(e) => setTitle(e.target.value)} required /></div>
          <div>
            <label className={fieldLabel}>Audience</label>
            <select className={fieldInput} value={audience} onChange={(e) => setAudience(e.target.value as 'customers' | 'providers' | 'all')}>
              <option value="customers">Customers</option>
              <option value="providers">Providers</option>
              <option value="all">All</option>
            </select>
          </div>
          <div className="md:col-span-2"><label className={fieldLabel}>Body</label><input className={fieldInput} value={body} onChange={(e) => setBody(e.target.value)} required /></div>
          <div><label className={fieldLabel}>Priority</label><input type="number" className={fieldInput} value={priority} onChange={(e) => setPriority(Number(e.target.value))} /></div>
          <div className="flex items-end"><button type="submit" className={btnPrimary}>Publish banner</button></div>
        </form>
      </Card>
      {msg && <p className="text-sm text-black">{msg}</p>}
      <div className="space-y-3">
        {items.map((item) => (
          <Card key={item.id} className="flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-black">{item.title}</p>
              <p className="text-xs text-neutral-500">{item.body} · {item.audience} · priority {item.priority}</p>
            </div>
            <Badge solid={item.status === 'published'}>{item.status}</Badge>
          </Card>
        ))}
      </div>
    </div>
  );
}

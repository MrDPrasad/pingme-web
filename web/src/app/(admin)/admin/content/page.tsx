'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { ContentDoc } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { Carousel } from '@/components/Carousel';
import { Badge, Card, btnPrimary, btnSecondary, fieldInput, fieldLabel } from '@/components/ui';

export default function AdminContentPage() {
  const [items, setItems] = useState<ContentDoc[]>([]);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [type, setType] = useState<'banner' | 'announcement'>('banner');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaHref, setCtaHref] = useState('');
  const [audience, setAudience] = useState<'customers' | 'providers' | 'all'>('customers');
  const [startAt, setStartAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [endAt, setEndAt] = useState(() => new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
  const [priority, setPriority] = useState(10);
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>('published');
  const [previewMode, setPreviewMode] = useState<'desktop' | 'phone'>('desktop');
  const [msg, setMsg] = useState('');

  async function load() {
    const { db } = getFirebase();
    if (!db) return;
    const snap = await getDocs(query(collection(db, 'content'), orderBy('priority', 'desc'), limit(20)));
    setItems(snap.docs.map((d) => d.data() as ContentDoc));
  }

  useEffect(() => { load(); }, []);

  function startEdit(item: ContentDoc) {
    setEditingId(item.id);
    setType(item.type);
    setTitle(item.title);
    setBody(item.body);
    setImageUrl(item.imageUrl ?? '');
    setCtaLabel(item.ctaLabel ?? '');
    setCtaHref(item.ctaHref ?? '');
    setAudience(item.audience);
    setStartAt(item.startAt.slice(0, 10));
    setEndAt(item.endAt.slice(0, 10));
    setPriority(item.priority);
    setStatus(item.status);
  }

  function resetForm() {
    setEditingId(undefined);
    setTitle('');
    setBody('');
    setImageUrl('');
    setCtaLabel('');
    setCtaHref('');
    setPriority(10);
    setStatus('published');
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      await callFn('adminSaveContent', {
        ...(editingId ? { id: editingId } : {}),
        type,
        title,
        body,
        ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : {}),
        ...(ctaLabel.trim() ? { ctaLabel: ctaLabel.trim() } : {}),
        ...(ctaHref.trim() ? { ctaHref: ctaHref.trim() } : {}),
        audience,
        priority: Number(priority),
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
        status,
      });
      resetForm();
      setMsg('Carousel slide saved.');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  const previewSlides = [
    ...(title.trim()
      ? [
          {
            id: 'draft-preview',
            type,
            title,
            body: body || 'Offer description preview',
            ctaLabel: ctaLabel || undefined,
            ctaHref: ctaHref || undefined,
          },
        ]
      : []),
    ...items.filter((i) => i.status === 'published' && i.id !== editingId),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-black">Offers carousel & content</h1>
          <p className="text-xs text-neutral-500">Create and schedule offer slides for the Home carousel.</p>
        </div>
        {editingId && (
          <button type="button" onClick={resetForm} className={`${btnSecondary} !w-auto px-4`}>
            New slide
          </button>
        )}
      </div>

      <Card>
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label className={fieldLabel}>Type</label>
            <select className={fieldInput} value={type} onChange={(e) => setType(e.target.value as 'banner' | 'announcement')}>
              <option value="banner">Offer banner</option>
              <option value="announcement">Announcement</option>
            </select>
          </div>
          <div>
            <label className={fieldLabel}>Audience</label>
            <select className={fieldInput} value={audience} onChange={(e) => setAudience(e.target.value as 'customers' | 'providers' | 'all')}>
              <option value="customers">Customers</option>
              <option value="providers">Providers</option>
              <option value="all">All</option>
            </select>
          </div>
          <div>
            <label className={fieldLabel}>Status</label>
            <select className={fieldInput} value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'published' | 'archived')}>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div className="md:col-span-2"><label className={fieldLabel}>Headline</label><input className={fieldInput} value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="₹50 off your first home clean" /></div>
          <div><label className={fieldLabel}>Priority (higher = first)</label><input type="number" className={fieldInput} value={priority} onChange={(e) => setPriority(Number(e.target.value))} /></div>
          <div className="md:col-span-3"><label className={fieldLabel}>Offer body</label><input className={fieldInput} value={body} onChange={(e) => setBody(e.target.value)} required placeholder="Use code WELCOME50 on orders above ₹500" /></div>
          <div><label className={fieldLabel}>Image URL (optional)</label><input className={fieldInput} value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="/images/services/deep.jpg" /></div>
          <div><label className={fieldLabel}>Button label (optional)</label><input className={fieldInput} value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} placeholder="Book now" /></div>
          <div><label className={fieldLabel}>Button link (optional)</label><input className={fieldInput} value={ctaHref} onChange={(e) => setCtaHref(e.target.value)} placeholder="/service/deep" /></div>
          <div><label className={fieldLabel}>Start date</label><input type="date" className={fieldInput} value={startAt} onChange={(e) => setStartAt(e.target.value)} required /></div>
          <div><label className={fieldLabel}>End date</label><input type="date" className={fieldInput} value={endAt} onChange={(e) => setEndAt(e.target.value)} required /></div>
          <div className="flex items-end"><button type="submit" className={btnPrimary}>{editingId ? 'Update slide' : 'Publish slide'}</button></div>
        </form>
      </Card>

      {msg && <p className="text-sm text-black">{msg}</p>}

      {previewSlides.length > 0 && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-neutral-500">Live carousel preview</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setPreviewMode('phone')} className={`text-xs px-3 py-1.5 rounded-lg border ${previewMode === 'phone' ? 'bg-black text-white border-black' : 'border-neutral-300'}`}>Phone (390px)</button>
              <button type="button" onClick={() => setPreviewMode('desktop')} className={`text-xs px-3 py-1.5 rounded-lg border ${previewMode === 'desktop' ? 'bg-black text-white border-black' : 'border-neutral-300'}`}>Desktop</button>
            </div>
          </div>
          <div className={previewMode === 'phone' ? 'max-w-[390px] mx-auto' : 'w-full'}>
            <Carousel
              items={previewSlides}
              ariaLabel="Admin preview carousel"
              autoPlayMs={0}
              renderItem={(idx) => {
                const s = previewSlides[idx];
                return (
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
                    <div>
                      <Badge solid={s.type === 'banner'}>{s.type === 'banner' ? 'Offer' : 'Update'}</Badge>
                      <p className="mt-2 font-semibold text-black">{s.title}</p>
                      <p className="text-xs text-neutral-600">{s.body}</p>
                    </div>
                    {s.ctaLabel && (
                      <span className="inline-flex min-h-[36px] items-center justify-center rounded-xl bg-black px-4 text-xs font-medium text-white">
                        {s.ctaLabel}
                      </span>
                    )}
                  </div>
                );
              }}
            />
          </div>
        </Card>
      )}

      <div className="space-y-3">
        {items.map((item) => (
          <Card key={item.id} onClick={() => startEdit(item)} className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold text-black truncate">{item.title}</p>
              <p className="text-xs text-neutral-500 truncate">{item.body} · {item.audience} · priority {item.priority}</p>
            </div>
            <Badge solid={item.status === 'published'}>{item.status}</Badge>
          </Card>
        ))}
      </div>
    </div>
  );
}

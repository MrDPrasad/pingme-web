'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CategoryDoc, ZoneDoc } from '@pingme/shared';
import { useAuth } from '@/lib/authContext';
import { callFn, fetchPublishedCatalogue } from '@/lib/repo';
import { PageHeader } from '@/components/PageHeader';
import { Card, btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

export default function ProviderOnboardingPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [categories, setCategories] = useState<CategoryDoc[]>([]);
  const [zones, setZones] = useState<ZoneDoc[]>([]);

  const [name, setName] = useState('');
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [selectedZones, setSelectedZones] = useState<string[]>([]);
  const [radiusM, setRadiusM] = useState(8000);
  const [agreementAccepted, setAgreementAccepted] = useState(false);
  const [kycStatus, setKycStatus] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchPublishedCatalogue().then((cat) => {
      setCategories(cat.categories);
      setZones(cat.zones);
    });
  }, []);

  async function handleFileUpload(type: 'id_proof' | 'selfie' | 'certificate', file: File | undefined) {
    if (!file) return;
    setKycStatus((prev) => ({ ...prev, [type]: 'Uploading…' }));
    try {
      const contentType = (['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)
        ? file.type
        : 'image/jpeg') as 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';

      const { uploadUrl } = await callFn<
        { type: string; contentType: string },
        { docId: string; storagePath: string; uploadUrl: string }
      >('uploadProviderDocument', { type, contentType });

      await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: file,
      });

      setKycStatus((prev) => ({ ...prev, [type]: 'Uploaded' }));
    } catch (err) {
      setKycStatus((prev) => ({
        ...prev,
        [type]: err instanceof Error ? err.message : 'Upload failed',
      }));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      router.push('/provider/login');
      return;
    }
    if (!agreementAccepted) {
      setMsg('Please accept the provider partner agreement.');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      await callFn('providerSaveProfile', {
        name: name.trim(),
        categories: selectedCats,
        zones: selectedZones,
        customRadiusM: Number(radiusM),
        agreementVersion: '2026-12-v1',
      });
      router.push('/provider/permissions');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to save onboarding.');
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Provider onboarding" />
      <main className="px-4 sm:px-6 pt-6 pb-10 max-w-xl mx-auto">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="prov-name" className={fieldLabel}>Full name</label>
            <input
              id="prov-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={fieldInput}
            />
          </div>

          <div>
            <span className={fieldLabel}>Categories</span>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => {
                const active = selectedCats.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setSelectedCats((prev) =>
                        active ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                      )
                    }
                    className={`min-h-[44px] rounded-xl border px-4 text-sm font-medium ${
                      active ? 'border-black bg-black text-white' : 'border-neutral-300 bg-white text-black'
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className={fieldLabel}>Service areas (zones)</span>
            <div className="flex flex-wrap gap-2">
              {zones.map((z) => {
                const active = selectedZones.includes(z.id);
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() =>
                      setSelectedZones((prev) =>
                        active ? prev.filter((id) => id !== z.id) : [...prev, z.id]
                      )
                    }
                    className={`min-h-[44px] rounded-xl border px-4 text-sm font-medium ${
                      active ? 'border-black bg-black text-white' : 'border-neutral-300 bg-white text-black'
                    }`}
                  >
                    {z.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="prov-radius" className={fieldLabel}>Service radius (metres)</label>
            <input
              id="prov-radius"
              type="number"
              min={1000}
              max={50000}
              step={500}
              value={radiusM}
              onChange={(e) => setRadiusM(Number(e.target.value))}
              className={fieldInput}
            />
          </div>

          <Card className="space-y-4">
            <h2 className="text-sm font-semibold text-black">KYC documents</h2>
            {(
              [
                { type: 'id_proof', label: 'Government ID (Aadhaar / PAN / DL)' },
                { type: 'selfie', label: 'Live selfie photo' },
                { type: 'certificate', label: 'Skill certificate (optional)' },
              ] as const
            ).map((doc) => (
              <div key={doc.type} className="flex flex-col gap-1">
                <label className="text-xs font-medium text-neutral-700">{doc.label}</label>
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => handleFileUpload(doc.type, e.target.files?.[0])}
                    className="text-xs"
                  />
                  {kycStatus[doc.type] && (
                    <span className="text-xs font-medium text-black">{kycStatus[doc.type]}</span>
                  )}
                </div>
              </div>
            ))}
          </Card>

          <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={agreementAccepted}
              onChange={(e) => setAgreementAccepted(e.target.checked)}
              className="mt-1 h-4 w-4 accent-black"
            />
            <span className="text-[13px] text-black">
              I accept the PINGME Partner Agreement (v2026-12-v1), safety guidelines, and off-platform contact policy.
            </span>
          </label>

          {msg && <p className="text-[13px] text-black">{msg}</p>}

          <button type="submit" disabled={busy || selectedCats.length === 0 || selectedZones.length === 0} className={btnPrimary}>
            {busy ? 'Submitting…' : 'Submit for KYC review'}
          </button>
        </form>
      </main>
    </>
  );
}

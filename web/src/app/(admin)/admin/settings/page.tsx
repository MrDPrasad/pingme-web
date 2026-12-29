'use client';

import { useEffect, useState } from 'react';
import { AppConfig } from '@pingme/shared';
import { callFn, fetchAppConfig } from '@/lib/repo';
import { Card, Toggle, btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

export default function AdminSettingsPage() {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetchAppConfig().then(setConfig);
  }, []);

  async function save() {
    if (!config) return;
    try {
      const updated = await callFn<AppConfig, AppConfig>('adminSaveConfig', config);
      setConfig(updated);
      setMsg(`Saved config v${updated.version}.`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  if (!config) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold text-black">Settings</h1>
        <p className="text-sm text-neutral-500">Connect Firebase and run scripts/seed.mjs to load config/app.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-2xl font-semibold text-black">Settings (super_admin)</h1>
      {msg && <p className="text-sm text-black">{msg}</p>}

      <Card className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-neutral-500">Feature flags / kill switches</h2>
        {(['bookingEnabled', 'paymentsEnabled', 'providerOnboardingEnabled', 'mapsEnabled', 'maintenanceMode', 'routePayoutsEnabled', 'videoDeliverablesEnabled'] as const).map((flag) => (
          <div key={flag} className="flex items-center justify-between py-1">
            <span className="text-sm font-medium text-black">{flag}</span>
            <Toggle
              checked={config.featureFlags[flag]}
              ariaLabel={flag}
              onChange={(val) =>
                setConfig({ ...config, featureFlags: { ...config.featureFlags, [flag]: val } })
              }
            />
          </div>
        ))}
      </Card>

      <Card className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={fieldLabel}>OTP max / phone / hour</label>
          <input type="number" className={fieldInput} value={config.otp.maxRequestsPerPhonePerHour} onChange={(e) => setConfig({ ...config, otp: { ...config.otp, maxRequestsPerPhonePerHour: Number(e.target.value) } })} />
        </div>
        <div>
          <label className={fieldLabel}>Default zone radius (m)</label>
          <input type="number" className={fieldInput} value={config.defaultZoneRadiusM} onChange={(e) => setConfig({ ...config, defaultZoneRadiusM: Number(e.target.value) })} />
        </div>
        <div>
          <label className={fieldLabel}>Offer timeout (sec)</label>
          <input type="number" className={fieldInput} value={config.matching.offerTimeoutSeconds} onChange={(e) => setConfig({ ...config, matching: { ...config.matching, offerTimeoutSeconds: Number(e.target.value) } })} />
        </div>
        <div>
          <label className={fieldLabel}>Maps quota alert threshold</label>
          <input type="number" className={fieldInput} value={config.alerts.mapsMonthlyQuotaThreshold} onChange={(e) => setConfig({ ...config, alerts: { ...config.alerts, mapsMonthlyQuotaThreshold: Number(e.target.value) } })} />
        </div>
      </Card>

      <button type="button" onClick={save} className={`${btnPrimary} !w-auto px-6`}>
        Save settings
      </button>
    </div>
  );
}

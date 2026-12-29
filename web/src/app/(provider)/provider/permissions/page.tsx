'use client';

import { useEffect, useState } from 'react';
import { Check, AlertTriangle } from 'lucide-react';
import { callFn } from '@/lib/repo';
import { registerBrowserFcmToken } from '@/lib/fcm';
import { PageHeader } from '@/components/PageHeader';
import { ButtonLink, Card, btnPrimary, btnSecondary } from '@/components/ui';

export default function ProviderPermissionsPage() {
  const [notifState, setNotifState] = useState<string>('default');
  const [locGranted, setLocGranted] = useState(false);
  const [batteryAck, setBatteryAck] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifState(Notification.permission);
    }
  }, []);

  async function requestNotifications() {
    if (!('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifState(perm);
    if (perm === 'granted') {
      const fcmToken = await registerBrowserFcmToken();
      await callFn('providerRegisterFcmToken', {
        notificationsGranted: true,
        ...(fcmToken ? { token: fcmToken } : {}),
      }).catch(() => {});
    }
  }

  function requestLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      () => setLocGranted(true),
      () => setLocGranted(false)
    );
  }

  return (
    <>
      <PageHeader title="Permissions checklist" />
      <main className="px-4 sm:px-6 pt-6 pb-10 max-w-xl mx-auto space-y-4">
        <p className="text-[14px] text-neutral-600">
          You must enable notifications before going online so incoming job rings wake you reliably.
        </p>

        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[15px] font-semibold text-black">1. Notifications (required)</p>
              <p className="text-xs text-neutral-500">Status: {notifState}</p>
            </div>
            {notifState === 'granted' ? (
              <Check className="h-5 w-5 text-black" strokeWidth={2} />
            ) : (
              <AlertTriangle className="h-5 w-5 text-black" strokeWidth={1.8} />
            )}
          </div>
          {notifState !== 'granted' && (
            <button type="button" onClick={requestNotifications} className={btnPrimary}>
              Allow notifications
            </button>
          )}
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[15px] font-semibold text-black">2. Location access</p>
              <p className="text-xs text-neutral-500">Shared only while En route or In progress</p>
            </div>
            {locGranted && <Check className="h-5 w-5 text-black" strokeWidth={2} />}
          </div>
          {!locGranted && (
            <button type="button" onClick={requestLocation} className={btnSecondary}>
              Allow location
            </button>
          )}
        </Card>

        <Card className="space-y-2">
          <p className="text-[15px] font-semibold text-black">3. Android battery optimisation & keep app open</p>
          <p className="text-[13px] text-neutral-600">
            Set PINGME to Unrestricted battery usage in Android Settings and keep the app open in recents during your shift.
          </p>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 pt-1">
            <input
              type="checkbox"
              checked={batteryAck}
              onChange={(e) => setBatteryAck(e.target.checked)}
              className="h-4 w-4 accent-black"
            />
            <span className="text-xs font-medium text-black">I have reviewed battery optimisation tips</span>
          </label>
        </Card>

        <ButtonLink href="/provider" variant="primary">
          Go to provider dashboard
        </ButtonLink>
      </main>
    </>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function useOnlineStatus() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    setOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return online;
}

export function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print sticky top-0 z-50 flex min-h-[40px] items-center justify-center gap-2 bg-black px-4 py-2 text-xs font-medium text-white"
    >
      <WifiOff className="h-4 w-4 shrink-0" strokeWidth={1.8} />
      <span>You are offline. Viewing cached data — network actions are disabled.</span>
    </div>
  );
}

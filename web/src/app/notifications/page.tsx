'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { NotificationItemDoc } from '@pingme/shared';
import { useAuth } from '@/lib/authContext';
import { callFn, fetchNotifications, markNotificationRead } from '@/lib/repo';
import { registerBrowserFcmToken } from '@/lib/fcm';
import { PageHeader } from '@/components/PageHeader';
import { Badge, Card, btnSecondary } from '@/components/ui';

export default function NotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<NotificationItemDoc[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [pushMsg, setPushMsg] = useState('');

  async function enablePush() {
    if (!('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      setPushMsg('Notification permission was not granted.');
      return;
    }
    const token = await registerBrowserFcmToken();
    if (token) {
      await callFn('customerRegisterFcmToken', { token });
      setPushMsg('Push notifications enabled.');
    } else {
      setPushMsg('Notifications allowed (VAPID key pending in .env).');
    }
  }

  useEffect(() => {
    if (!user) {
      setLoaded(true);
      return;
    }
    fetchNotifications(user.uid).then((list) => {
      setItems(list);
      setLoaded(true);
    });
  }, [user]);

  async function handleRead(item: NotificationItemDoc) {
    if (!user || item.read) return;
    await markNotificationRead(user.uid, item.id);
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, read: true } : i)));
  }

  return (
    <>
      <PageHeader title="Notifications" />
      <main className="px-4 sm:px-6 pt-5 pb-8 max-w-2xl space-y-3">
        {user && (
          <div className="space-y-2">
            <button type="button" onClick={enablePush} className={btnSecondary}>
              Enable web push notifications
            </button>
            {pushMsg && <p className="text-xs text-black">{pushMsg}</p>}
          </div>
        )}
        {!loaded ? (
          <p className="text-[14px] text-neutral-500">Loading…</p>
        ) : !user ? (
          <p className="text-[14px] text-neutral-500">Sign in to see your notifications.</p>
        ) : items.length === 0 ? (
          <p className="text-[14px] text-neutral-500">You are all caught up.</p>
        ) : (
          items.map((item) => (
            <Card key={item.id} onClick={() => handleRead(item)} className={!item.read ? 'border-black' : ''}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-black">{item.title}</p>
                  <p className="mt-1 text-[13px] text-neutral-600">{item.body}</p>
                  {item.link && (
                    <Link href={item.link} className="mt-2 inline-block text-xs font-medium underline underline-offset-4 text-black">
                      Open
                    </Link>
                  )}
                </div>
                {!item.read && <Badge solid>New</Badge>}
              </div>
            </Card>
          ))
        )}
      </main>
    </>
  );
}

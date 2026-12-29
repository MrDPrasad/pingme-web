self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: 'PINGME', body: event.data.text() } };
  }

  const data = payload.data || {};
  const notif = payload.notification || {};
  const isRing = data.type === 'incoming_job_ring';

  const title = isRing
    ? `Incoming job: ${data.serviceName || 'New booking'}`
    : notif.title || 'PINGME';
  const body = isRing
    ? `${data.date || ''} · ${data.slot || ''} · ${data.area || ''} (${data.payoutDisplay || ''})`
    : notif.body || '';

  const targetUrl = isRing
    ? '/provider'
    : data.link || '/notifications';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icon.svg',
      badge: '/icon.svg',
      requireInteraction: isRing,
      vibrate: isRing ? [400, 200, 400, 200, 400] : [200],
      data: { url: targetUrl, ...data },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) {
          client.navigate(url);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(url);
      }
      return undefined;
    })
  );
});

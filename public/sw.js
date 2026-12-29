self.addEventListener('push', event => {
  let notification = {
    title: 'NAEL BUSINESS',
    body: 'عندك إشعار جديد',
    url: '/'
  };

  if (event.data) {
    try {
      notification = {
        ...notification,
        ...event.data.json()
      };
    } catch {
      notification.body = event.data.text();
    }
  }

  const options = {
    body: notification.body,
    data: {
      url: notification.url || '/'
    },
    badge: '/favicon.ico',
    tag: notification.tag || 'nael-business-notification',
    renotify: true,
    requireInteraction: true
  };

  event.waitUntil(
    self.registration.showNotification(
      notification.title || 'NAEL BUSINESS',
      options
    )
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();

  const targetUrl = new URL(
    event.notification.data?.url || '/',
    self.location.origin
  ).href;

  event.waitUntil(
    clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    }).then(windowClients => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin)) {
          return client.navigate(targetUrl).then(() => client.focus());
        }
      }

      return clients.openWindow(targetUrl);
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var data = event.notification.data || null;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (var i = 0; i < clientList.length; i++) {
        var client = clientList[i];
        if ('focus' in client) {
          client.focus();
          client.postMessage({ type: 'PLAY_BLAST_VOICE', payload: data });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('/').then(function (newClient) {
          if (newClient && data) {
            setTimeout(function () {
              newClient.postMessage({ type: 'PLAY_BLAST_VOICE', payload: data });
            }, 900);
          }
        });
      }
    }),
  );
});

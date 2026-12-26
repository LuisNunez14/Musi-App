/* Service worker: hace que la app funcione sin internet. */
const VERSION = 'mimusica-v19';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'manifest.webmanifest',
  'logo.png', 'devices.js', 'lyrics.js', 'backup.js', 'notify.js', 'lib/peerjs.min.js', 'lib/qrcode.js', 'lib/jsQR.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, {cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k !== VERSION && k !== 'mimusica-custom').map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const file = url.pathname.split('/').pop();

  // Nombre e ícono personalizados
  if ((file === 'manifest.webmanifest' && !url.searchParams.has('orig')) || file === 'custom-icon.png') {
    e.respondWith((async () => {
      const custom = await caches.open('mimusica-custom');
      const hit = await custom.match(file);
      if (hit) return hit;
      return (await caches.match(file, {ignoreSearch:true})) || fetch(req);
    })());
    return;
  }

  // El logo siempre se busca primero en internet, para que un logo nuevo aparezca solo
  if (file === 'logo.png') {
    e.respondWith(fetch(req, {cache:'no-store'}).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put('logo.png', copy)); }
      return r;
    }).catch(() => caches.match('logo.png')));
    return;
  }

  // Red primero para la página (para recibir actualizaciones), caché si no hay internet
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req, {cache:'no-cache'}).then(r => {
      const copy = r.clone(); caches.open(VERSION).then(c => c.put('index.html', copy)); return r;
    }).catch(() => caches.match('index.html')));
    return;
  }

  // Red primero (así nunca se mezclan archivos viejos y nuevos); sin internet, usa la copia guardada
  e.respondWith(fetch(req, {cache:'no-cache'}).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return r;
  }).catch(() => caches.match(req, {ignoreSearch:true})));
});

// Tocar una notificación abre la app
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window', includeUncontrolled:true}).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});

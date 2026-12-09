/* StatUp: guarda la app en el móvil para abrir al instante y funcionar sin internet.
   La versión llega en la URL de registro (sw.js?v=BUILD): al publicar cambia sola. */
const V = new URL(self.location).searchParams.get('v') || 'dev';
const CORE = 'statup-core-' + V;   // código de esta versión
const ART = 'statup-art';          // ilustraciones y vídeos (llevan su propia versión en la URL)
const FONTS = 'statup-fonts';
const q = '?v=' + V;
const PRECACHE = [
  './', 'index.html' , 'manifest.json' + q, 'config.js' + q, 'vendor/supabase.js',
  'pin.js' + q, 'pin.css' + q, 'js/figure3d.css' + q,
  'js/catalog.js' + q, 'js/figure3d.js' + q, 'js/system.js' + q, 'js/fx.js' + q, 'js/art.js' + q,
  'js/howto.js' + q, 'js/social.js' + q, 'js/guild.js' + q, 'js/coach.js' + q,
  'icon.svg', 'apple-touch-icon.png?v=2', 'statup-192.png', 'statup-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CORE).then(c => Promise.all(PRECACHE.map(u =>
    fetch(u, { cache: 'no-cache' }).then(r => r.ok ? c.put(u, r) : null).catch(() => null)
  ))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('statup-core-') && k !== CORE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* Página: primero la red (para tener siempre la última versión) con 2,5 s de margen; si no hay red o tarda, la guardada. */
async function page(req) {
  const c = await caches.open(CORE);
  const net = fetch(req).then(r => { if (r.ok) c.put('index.html', r.clone()); return r; });
  const timeout = new Promise(res => setTimeout(res, 2500));
  try {
    const r = await Promise.race([net, timeout]);
    if (r) return r;
  } catch (e) { /* sin red */ }
  const cached = await c.match('index.html') || await c.match('./');
  return cached || net;
}

/* Archivos versionados (?v=), arte e iconos: primero lo guardado; si falta, red y se guarda. */
async function cacheFirst(req, name) {
  const c = await caches.open(name);
  const hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === self.location.origin) {
    if (req.mode === 'navigate' || u.pathname.endsWith('/index.html')) { e.respondWith(page(req)); return; }
    if (u.pathname.endsWith('/sw.js')) return;
    if (/\/(art|avatars)\//.test(u.pathname)) { e.respondWith(cacheFirst(req, ART)); return; }
    if (u.search.includes('v=') || /\.(png|svg|webp|jpg|woff2?)$/.test(u.pathname) || u.pathname.endsWith('/vendor/supabase.js')) { e.respondWith(cacheFirst(req, CORE)); return; }
    return;
  }
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') { e.respondWith(cacheFirst(req, FONTS)); return; }
});

/* Aviso de fin de descanso cuando la app está en segundo plano. */
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'notify' && self.registration.showNotification) {
    self.registration.showNotification(d.title || 'StatUp', { body: d.body || '', tag: d.tag || 'statup', renotify: true, icon: 'statup-192.png', badge: 'statup-192.png', vibrate: [200, 100, 200] });
  }
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});

/* При зміні версій файлів оновлюйте їхні URL тут і в index.html
   та підвищуйте номер кешу. URL з версією має збігатися для онлайн і офлайн. */
const CACHE_PREFIX = 'nutri-konstruktor-';
const CACHE = CACHE_PREFIX + 'v66.1';
const ASSETS = [
  './', './index.html', './styles.css?v=66', './food-data.js?v=64', './dish-planner.js?v=66.1', './app.js?v=64', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './training-constructor-preview.jpg', './training-exercise-preview.webp',
  './balanced-plate-banner-wide.jpg',
  './i18n-ui.js?v=63', './i18n-safety.js?v=55', './i18n-foods-1.js?v=55', './i18n-foods-2.js?v=59', './i18n-recipes.js?v=59', './i18n-sprint2.js?v=55', './i18n-adaptive.js?v=55', './i18n-checkin.js?v=55', './i18n-weighing.js?v=55', './i18n.js?v=64'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(asset=>new Request(asset,{cache:'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* мережа спершу (щоб оновлення підтягувались), кеш — як офлайн-резерв */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const sameOrigin = new URL(e.request.url).origin === self.location.origin;
        if (sameOrigin && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(e.request, {ignoreSearch:e.request.mode==='navigate'})
        .then(hit => hit || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});

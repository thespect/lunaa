const CACHE = 'lunaa-three-v7';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './ai-engine.js',
  './weather.js',
  './multiplayer.js',
  './games.js',
  './games-sfx.js',
  './games-three-models.js',
  './games-three.js',
  './games-3d.js',
  './games-action.js',
  './games-arcade.js',
  './games-puzzle.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event =>
  event.waitUntil(
    caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())
  )
);

self.addEventListener('activate', event =>
  event.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  )
);

self.addEventListener('fetch', event => {
  if (event.request.method === 'GET' && new URL(event.request.url).origin === self.location.origin) {
    event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
  }
});

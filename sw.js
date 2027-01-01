// Remplacé par la version et le numéro de publication dans .github/workflows/publier.yml.
const VERSION = 'dev';
const PREFIX = 'ecole-de-musique-';
const CACHE = PREFIX + VERSION;
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'fonts/bricolage.woff2', 'fonts/hanken.woff2', 'fonts/bodoni.woff2',
  ...['app', 'arrange', 'audio', 'band', 'calibration', 'capture', 'challenge', 'chords', 'colors', 'compose', 'ear', 'home', 'improvise', 'lessons', 'loop', 'midi', 'notation', 'notes', 'orchestra', 'parents', 'parts', 'piano', 'pitch', 'profiles', 'reading', 'recorder', 'rewards', 'rhythm', 'score', 'session', 'singing', 'songs', 'sound', 'store', 'strings', 'studio', 'ui', 'version'].map((f) => `js/${f}.js`),
  ...[47, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84].map((n) => `samples/p${n}.mp3`),
  ...['clar52', 'clar59', 'clar65', 'clar72', 'cor48', 'cor55', 'cor62', 'cor69', 'flute60', 'flute67', 'flute74', 'flute81', 'trompette55', 'trompette62', 'trompette69', 'trompette76', 'xylo67', 'xylo74', 'xylo81', 'violon55', 'violon62', 'violon69', 'violon76', 'violon81', 'cello36', 'cello43', 'cello50', 'cello57', 'cello62'].map((n) => `samples/orc/${n}.mp3`),
  ...['guitare40', 'guitare45', 'guitare50', 'guitare55', 'guitare59', 'guitare64', 'guitare69', 'guitare74', 'basse28', 'basse33', 'basse38'].map((n) => `samples/gtr/${n}.mp3`),
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
// Ne supprime que les anciens caches de cette application : github.io est partagé avec vos autres projets.
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});

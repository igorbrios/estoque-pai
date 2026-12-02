// Guarda o app no celular para abrir sem internet.
// Toda vez que mudar algum arquivo do app, aumente a VERSAO para o celular baixar de novo.
const VERSAO = 'viveiro-v5';
const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/app.js',
  './js/armazem.js',
  './js/csv.js', './js/planilha-inicial.js', './js/lotes.js', './js/telas.js', './js/backup.js',
  './js/mapa/mapa.js',
  './js/mapa/mapa.css',
  './js/mapa/geometria.js',
  './js/mapa/chao.js',
  './icones/icone-192.png',
  './icones/icone-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

// Primeiro o que está guardado; se não tiver, tenta a internet.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((salvo) => salvo || fetch(e.request)),
  );
});

/*
 * Service worker: the site without internet, and the daily reminder.
 *   pages, scripts, styles  → internet first, so a corrected lesson reaches the student at once; the saved copy only when
 *                             there is no internet or no answer within WAIT
 *   pictures and sounds     → the saved copy first, refreshed behind the scenes
 *   fonts and Three.js      → the saved copy first (their addresses carry a version)
 * Nothing else is touched (analytics, ads, the reminder server). To drop every saved copy, raise V.
 */
importScripts('remind.js');
const V = 1, PAGES = 'nouri-pages-' + V, FILES = 'nouri-files-' + V, CDN = 'nouri-cdn-' + V, WAIT = 4000;
const HOME = self.registration.scope, HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com'];
const HUB = ['fire', 'star', 'abacus', 'abc', 'atom', 'books', 'briefcase', 'compass', 'gradcap', 'laptop', 'ruler', 'school', 'testtube'];
const clean = u => { const x = new URL(u); x.search = ''; x.hash = ''; return x.href; };

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil((async () => {
  const add = async (n, list) => { const c = await caches.open(n); await Promise.all(list.map(u => fetch(new URL(u, HOME)).then(r => r.ok && !r.redirected && c.put(clean(new URL(u, HOME)), r)).catch(() => {}))); };
  await add(PAGES, ['./', 'responsive.css', 'analytics.js', 'ads.js', 'remind.js', 'app.js', 'manifest.webmanifest']);
  await add(FILES, HUB.map(n => `assets/hub/${n}.png`).concat('assets/app/icon-192.png', 'assets/app/nouri-think.png'));
})()); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith('nouri-') && ![PAGES, FILES, CDN].includes(n)) await caches.delete(n);
  await self.clients.claim();
})()));

/* keep a copy behind the scenes: the page does not wait for it. A full device only means no copy.
   Every answer must be read or cancelled: an unread one can hold one of the browser's six connections, and later requests wait */
const drop = r => { if (r.body && !r.bodyUsed) r.body.cancel().catch(() => {}); };
const put = (n, key, r) => r.status === 200 && !r.redirected ? caches.open(n).then(x => x.put(key, r)).catch(() => {}) : drop(r);
const save = (e, n, key, r) => { if (r.status === 200 && !r.redirected) e.waitUntil(put(n, key, r.clone())); return r; };
/* a lesson that was never opened here, and no internet */
const sorry = () => new Response(`<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noai, noimageai"><title>من غير نت • ذاكر مع نوري</title><script>{let t;try{t=localStorage.getItem('lesson-theme')}catch{}document.documentElement.dataset.theme=t||'light'}</script>
<style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;box-sizing:border-box;text-align:center;background:#fbfaf6;color:#14232e;font:600 16px/1.7 Cairo,system-ui,sans-serif}img{width:150px}h1{font:400 28px/1.3 Lalezar,Cairo,system-ui,sans-serif;margin:0}p{margin:0;color:#5f6f7a}a{margin-top:12px;background:#ff8a00;color:#fff;text-decoration:none;font:400 21px Lalezar,Cairo,system-ui,sans-serif;padding:8px 34px;border-radius:18px;border-bottom:5px solid #c96b00}
[data-theme=dark] body{background:#0f1b24;color:#eef3f6}[data-theme=dark] p{color:#9fb1bd}</style>
<img src="${HOME}assets/app/nouri-think.png" alt=""><h1>الدرس ده محتاج نت أول مرة</h1><p>افتحه مرة والنت شغال، وبعدها هيفتح معاك في أي وقت.<br>الدروس اللي فتحتها قبل كده شغالة دلوقتي.</p><a href="${HOME}">رجوع للرئيسية</a></html>`, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } });

let slowTill = 0;   /* one long wait is enough: the page's own files then come from the saved copy at once */
async function netFirst(e, key, page) {
  const old = await (await caches.open(PAGES)).match(key);
  const net = fetch(e.request).then(r => save(e, PAGES, key, r));
  if (!old) return net.catch(x => { if (page) return sorry(); throw x; });
  e.waitUntil(net.catch(() => {}));
  return new Promise(ok => {
    let sent = false; const late = () => { if (!sent) { sent = true; slowTill = Date.now() + 15000; ok(old); } };
    setTimeout(late, !page && Date.now() < slowTill ? 0 : WAIT);
    net.then(r => { if (sent) return drop(r); sent = true; if (r.status >= 500) { drop(r); ok(old); } else ok(r); }, () => { if (!sent) { sent = true; ok(old); } });
  });
}
/* sound players ask for a part of the file */
async function part(r, range) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(range); if (!m) return r;
  const b = await r.arrayBuffer(), a = +m[1], z = m[2] ? Math.min(+m[2], b.byteLength - 1) : b.byteLength - 1;
  if (a > z) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${b.byteLength}` } });
  return new Response(b.slice(a, z + 1), { status: 206, headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream', 'content-length': z - a + 1, 'content-range': `bytes ${a}-${z}/${b.byteLength}`, 'accept-ranges': 'bytes' } });
}
async function savedFirst(e) {
  const key = e.request.url, old = await (await caches.open(FILES)).match(key), range = e.request.headers.get('range');
  const net = () => fetch(key, { credentials: 'same-origin' }), renew = () => e.waitUntil(net().then(r => put(FILES, key, r)).catch(() => {}));
  if (old) { renew(); return range ? part(old, range) : old; }
  if (!range) return net().then(r => save(e, FILES, key, r));
  renew(); return fetch(e.request);
}
async function cdnFirst(e) {
  const old = await (await caches.open(CDN)).match(e.request.url); if (old) return old;
  /* cors: a readable answer, so a broken one is never kept */
  return fetch(e.request.url, { mode: 'cors', credentials: 'omit' }).then(r => save(e, CDN, e.request.url, r)).catch(() => fetch(e.request));
}
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  if (HOSTS.includes(u.hostname)) return e.respondWith(cdnFirst(e));
  if (!r.url.startsWith(HOME)) return;
  if (r.mode === 'navigate') return e.respondWith(netFirst(e, clean(r.url).replace(/index\.html$/, ''), true));
  if (/\.(js|css|json|webmanifest)$/.test(u.pathname)) return e.respondWith(netFirst(e, clean(r.url)));
  if (/\.(png|jpe?g|webp|svg|gif|mp3|m4a|ogg|woff2?)$/.test(u.pathname)) return e.respondWith(savedFirst(e));
});
/* the installed app: opening a lesson also keeps the pictures of its later levels (offline.json). Sounds are kept as they are played */
self.addEventListener('message', e => { if (!e.data || !e.data.keep) return; e.waitUntil((async () => {
  const f = String(e.data.keep), list = ((await (await fetch(HOME + 'offline.json')).json())[f] || []).map(x => HOME + f + '/' + x), c = await caches.open(FILES);
  for (const u of list) if (!await c.match(u)) { const r = await fetch(u); if (r.status === 200) await c.put(u, r); }
})().catch(() => {})); });

/* ---------- the daily reminder ---------- */
self.addEventListener('push', e => e.waitUntil((async () => {
  let st = {}; try { st = await REMIND.load() || {}; } catch {}
  const c = REMIND.choose(st, Date.now());
  await self.registration.showNotification(c.title, { body: c.body, icon: `assets/app/nouri-${c.face}.png`, badge: 'assets/app/badge.png', lang: 'ar', dir: 'rtl', tag: 'nouri-daily', data: { mood: c.mood } });
  try { await REMIND.store({ ...st, ...c.mem }); } catch {}
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => {
  const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  /* a page of ours that is already open keeps its place (maybe in the middle of a level) */
  const open = all.find(c => c.url.startsWith(HOME)); if (open) return open.focus();
  return self.clients.openWindow(HOME + '?from=remind');
})()); });

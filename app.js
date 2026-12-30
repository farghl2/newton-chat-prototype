/*
 * The installable site: starts the service worker (sw.js) on every page, and offers «ثبّت نوري» on the home page where
 * the browser allows it (Chrome and its family). Not on iPhone yet: an app there starts with empty storage, so the
 * student's progress would look lost.
 */
(function () {
  var ROOT = new URL('.', document.currentScript.src).href, LS = 'install', ask = null, box, link, o, T = function (n) { (window.track || function () {})(n); };
  var get = function () { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } }, set = function (v) { try { localStorage.setItem(LS, JSON.stringify(v)); } catch (e) {} };
  var app = matchMedia('(display-mode: standalone)').matches;
  /* Android: keep the installed app above the phone's navigation bar. With viewport-fit=cover the page may be drawn behind it, over the main button */
  if (app && /Android/i.test(navigator.userAgent)) { var vp = document.querySelector('meta[name=viewport]'); if (vp) vp.content = vp.content.replace(/,?\s*viewport-fit=cover/, ''); }
  if ('serviceWorker' in navigator) window.addEventListener('load', function () {
    navigator.serviceWorker.register(ROOT + 'sw.js').catch(function () {});
    navigator.serviceWorker.ready.then(function (reg) {
      if (!app) return;
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();   /* keep the progress when the phone is short of space */
      var f = location.href.indexOf(ROOT) === 0 && location.pathname.slice(new URL(ROOT).pathname.length).split('/')[0];
      if (f && !/\./.test(f)) reg.active.postMessage({ keep: f });
    }).catch(function () {});
  });
  function draw() {
    if (!o) return;
    link.hidden = !ask; box.hidden = true; box.innerHTML = '';
    var me = get();
    /* after the first finished level, twice at most, two weeks apart, and never next to the reminder card */
    if (!ask || !(o.levels > 0) || (me.n || 0) > 1 || Date.now() - (me.later || 0) < 14 * 864e5 || document.querySelector('#remind .yes')) return;
    box.innerHTML = '<span class="nf">' + o.face('cheer') + '</span><div class="tx"><b>خلّي نوري على موبايلك</b><p>بيفتح بدوسة واحدة، والدروس اللي فتحتها بتشتغل من غير نت.</p><div class="rb"><button type="button" class="yes">ثبّت نوري</button><button type="button" class="no">مش دلوقتي</button></div></div>';
    box.hidden = false; box.querySelector('.yes').onclick = go;
    box.querySelector('.no').onclick = function () { set({ later: Date.now(), n: (me.n || 0) + 1 }); draw(); };
  }
  function go() {
    var e = ask; if (!e) return; ask = null; e.prompt();
    e.userChoice.then(function (c) { if (c.outcome !== 'accepted') { var me = get(); set({ later: Date.now(), n: (me.n || 0) + 1 }); } draw(); });
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ask = e; draw(); });
  window.addEventListener('appinstalled', function () { ask = null; T('app_installed'); draw(); });
  window.INSTALL = { home: function (x) { o = x; box = x.box; link = x.link; link.onclick = go; draw(); } };
})();

/*
 * The daily reminder. The same file runs in two places:
 *   - every page: keeps a small copy of the progress for the service worker, and tells the server when the next reminder is due
 *   - sw.js (service worker): picks Nouri's mood and words when the server's signal arrives
 * The signal is empty. The server knows only the push address and the time; the name and the progress never leave the device.
 * Empty API and KEY switch the whole feature off (see nouri-lessons-docs/NOTIFICATIONS-PLAN.md).
 */
(function (G) {
  var CFG = G.REMIND_CFG || {
    API: 'https://remind.farghl.com',    // the reminder server (nouri-lessons-docs/tools/push-worker)
    KEY: 'BAxx0KPHyBHf9QdsCHpsGMR_PdPU_06Irlv4srZ0H_rjUdU5TMNquA7MUBfUsUFmbZjvAbsyyfOOELcKgU3dsDk'   // its public key, from /key
  };
  var DAY = 864e5, LS = 'remind', isPage = typeof window !== 'undefined';

  /* ---------- small store that the service worker can read too (it has no localStorage) ---------- */
  function db(mode, fn) {
    return new Promise(function (ok, no) {
      var r = indexedDB.open('nouri', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onerror = function () { no(r.error); };
      r.onsuccess = function () {
        var t = r.result.transaction('kv', mode), q = fn(t.objectStore('kv'));
        t.oncomplete = function () { r.result.close(); ok(q && q.result); };
        t.onerror = t.onabort = function () { r.result.close(); no(t.error); };
      };
    });
  }
  var load = function () { return db('readonly', function (s) { return s.get('state'); }); };
  var store = function (v) { return db('readwrite', function (s) { return s.put(v, 'state'); }); };

  /* ---------- Nouri's moods. {n} = the name with «يا», {s} = days in a row, {s1} = one more, {l} = the level left half-way ---------- */
  var MOODS = {
    excited: { face: 'happy', say: [['المهمة الجاية جاهزة{n}!', '٥ دقايق بس، ونوري معاك.'], ['ميعادنا جه{n}!', 'زي امبارح بالظبط. مستوى صغير؟'], ['عندي لك لعبة جديدة', 'تعالى نشوف هتطلع إيه.']] },
    proud: { face: 'cheer', say: [['{s} ورا بعض{n}!', 'نخليهم {s1}؟ مستوى واحد كفاية.'], ['الشعلة والعة 🔥', '{s} من غير ما تقطع. كمّل!'], ['نوري فخور بيك{n}', '{s} ورا بعض مش قليلة.']] },
    worried: { face: 'think', say: [['الشعلة لسه مستنياك', 'عندك {s} ورا بعض. مستوى صغير يحافظ عليهم.'], ['فاضل حاجة صغيرة النهارده', 'مستوى واحد، والشعلة تفضل والعة.']] },
    curious: { face: 'wow', say: [['سايب «{l}» في النص!', 'نكمّل من نفس المكان؟'], ['كنا وصلنا لفين{n}؟', '«{l}» لسه مفتوح ومستنيك.']] },
    sad: { face: 'sad', say: [['وحشتني{n}', 'نرجع بمستوى واحد صغير؟'], ['المكان هادي من غيرك', 'مهمتك لسه محفوظة. ٥ دقايق ونرجع.']] },
    calm: { face: 'idle', say: [['مكانك محفوظ{n}', 'كل حاجة زي ما سبتها، وقت ما تحب.'], ['مفيش استعجال', 'لما تفضى، نكمّل من آخر حتة وقفنا عندها.']] },
    bye: { face: 'sad', say: [['مش هزعجك تاني{n}', 'ده آخر تذكير. لما تحب ترجع، أنا هنا.']] },
    done: { face: 'cheer', say: [['عاش{n}!', 'خلّصت مذاكرة النهارده. أشوفك بكرة.']] }
  };
  var iso = function (t) { return new Date(t).toISOString().slice(0, 10); };
  var ar = function (n) { return Number(n).toLocaleString('ar-EG'); };
  /* ١ يوم، يومين، ٣ أيام … ١١ يوم */
  var daysAr = function (n) { return n === 1 ? 'يوم' : n === 2 ? 'يومين' : ar(n) + (n <= 10 ? ' أيام' : ' يوم'); };
  function streakOf(days, now) {
    var set = {}, n = 0, t = now; (days || []).forEach(function (d) { set[d] = 1; });
    if (!set[iso(t)]) t -= DAY;
    while (set[iso(t)]) { n++; t -= DAY; }
    return n;
  }
  function moodOf(st, now) {
    var days = st.days || [], away = Math.max(1, Math.round((now - (st.open || now - DAY)) / DAY)), k = streakOf(days, now);
    if (days.indexOf(iso(now)) >= 0) return 'done';
    if (away >= 13) return 'bye';
    if (away >= 4) return 'calm';
    if (away >= 2) return 'sad';
    if (st.left) return 'curious';
    if (k >= 3) return st.mood === 'proud' ? 'worried' : 'proud';
    if (k === 2) return 'worried';
    return 'excited';
  }
  /* what to show now, and what to remember so the same words do not come twice in a row */
  function choose(st, now) {
    st = st || {};
    var m = moodOf(st, now), M = MOODS[m], k = streakOf(st.days, now), i = ((st.said || {})[m] || 0) % M.say.length, said = {};
    for (var x in st.said || {}) said[x] = st.said[x];
    said[m] = i + 1;
    var fill = function (t) {
      return t.replace('{n}', st.name ? ' يا ' + st.name : '').replace('{s1}', daysAr(k + 1)).replace('{s}', daysAr(k)).replace('{l}', st.left || '');
    };
    return { mood: m, face: M.face, title: fill(M.say[i][0]), body: fill(M.say[i][1]), mem: { mood: m, said: said } };
  }
  /* 24 hours after the first opening of the day; nothing between 11 at night and 8 in the morning */
  function dueAfter(t) {
    var d = new Date(t + DAY), h = d.getHours();
    if (h >= 23) { d.setDate(d.getDate() + 1); }
    if (h >= 23 || h < 8) d.setHours(8, 0, 0, 0);
    return d.getTime();
  }
  var R = G.REMIND = { choose: choose, moodOf: moodOf, dueAfter: dueAfter, load: load, store: store, daysAr: daysAr, MOODS: MOODS, cfg: CFG };
  if (!isPage) return;

  /* ================= pages ================= */
  var ROOT = new URL('.', document.currentScript.src).href;
  var get = function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  var set = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var on = !!(CFG.API && CFG.KEY), can = on && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && 'indexedDB' in window;
  var localDay = function (t) { var d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  var mine = function () { return get(LS) || {}; };
  var active = function () { return can && mine().on && Notification.permission === 'granted'; };

  /* the level left half-way in the last lesson, from the lesson's own saved progress (key = folder + version) */
  function leftLevel() {
    try {
      var f = (get('last-lesson').href.match(/([^/]+)\/$/) || [])[1], k = Object.keys(localStorage).filter(function (x) { return x.indexOf(f + '-v') === 0; }).sort().pop(), c = get(k).cur;
      return c && typeof c.l === 'number' && c.pos > 0 ? get('remind-lv')[f][c.l] || '' : '';
    } catch (e) { return ''; }
  }
  function snapshot() {
    if (!active()) return Promise.resolve();
    var p = get('student-profile') || {}, me = mine(), left = leftLevel();
    return load().then(function (o) {
      o = o || {};
      o.name = String(p.name || '').replace(/[<>]/g, '').slice(0, 20); o.days = (get('activity-days') || []).slice(-90); o.open = me.open || Date.now();
      o.left = left;
      return store(o);
    }).catch(function () {});
  }
  var post = function (path, body) {
    return fetch(CFG.API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined }).then(function (r) { if (!r.ok) throw new Error(r.status); });
  };
  var bytes = function (k) { return Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); }); };
  /* first opening of the day: move the reminder to this hour tomorrow. A failed call is tried again on the next page */
  function ping(force) {
    var me = mine(), now = Date.now(), day = localDay(now);
    if (!force && (!active() || me.day === day)) return Promise.resolve();   /* force = just agreed: succeed or fail, never silently skip */
    /* a second register() waits behind Chrome's update queue, sometimes for a minute: only when there is none yet */
    return navigator.serviceWorker.getRegistration(ROOT).then(function (g) { return g || navigator.serviceWorker.register(ROOT + 'sw.js'); }).then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
      return reg.pushManager.getSubscription().then(function (s) { return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(CFG.KEY) }); });
    }).then(function (s) { return post('/on', { endpoint: s.endpoint, due: dueAfter(now) }); })
      .then(function () { me = mine(); me.day = day; me.open = now; set(LS, me); return snapshot(); });
  }
  R.start = function () {
    return Notification.requestPermission().then(function (a) {
      if (a !== 'granted') return a;
      set(LS, { on: true }); return ping(true).then(function () { return a; });   /* if it fails, the yes is kept: ping() tries again on every page until the server has it */
    });
  };
  R.stop = function () {
    set(LS, { off: true });
    return navigator.serviceWorker.getRegistration(ROOT).then(function (reg) { return reg && reg.pushManager.getSubscription(); }).then(function (s) {
      if (s) return Promise.all([post('/off', { endpoint: s.endpoint }).catch(function () {}), s.unsubscribe()]);
    });
  };
  /* the home page: an invitation after the first finished level, and a small switch at the bottom */
  R.home = function (o) {
    if (!can) return;
    set('remind-lv', o.names);
    var box = o.box, link = o.link, me = mine(), T = window.track || function () {};
    var draw = function (h) { box.innerHTML = h; box.hidden = !h; };
    var card = function (m, t, p, b) { draw('<span class="nf">' + o.face(m) + '</span><div class="tx"><b>' + t + '</b><p>' + p + '</p>' + (b || '') + '</div>'); };
    var refresh = function () { link.hidden = Notification.permission === 'denied' || !(o.levels > 0); link.textContent = active() ? 'وقّف التذكير' : 'فكّرني كل يوم'; };
    var go = function () {
      card('idle', 'ثواني…', 'بظبط التذكير.');   /* the browser vendor's answer can take several seconds */
      R.start().then(function (a) {
        if (a === 'granted') { T('remind_on'); card('cheer', 'اتفقنا!', 'هفكّرك بكرة في نفس الوقت. تقدر توقّف التذكير من آخر الصفحة.'); }
        else { set(LS, { later: Date.now(), n: 9 }); card('happy', 'ولا يهمك', 'من غير تذكير. ' + (a === 'denied' ? 'لو غيّرت رأيك، اسمح بالإشعارات من إعدادات المتصفح.' : '')); }
        refresh();
      }, function () {
        var again = function (n) { setTimeout(function () { if (!active()) return; ping().then(function () { T('remind_on'); card('cheer', 'اتفقنا!', 'هفكّرك بكرة في نفس الوقت. تقدر توقّف التذكير من آخر الصفحة.'); }, function () { if (n) again(n - 1); }); }, 20000); };
        card('think', 'السيرفر مش بيرد دلوقتي', 'موافقتك محفوظة، وهجرّب تاني لوحدي كل ما تفتح الموقع.'); refresh(); again(3);
      });
    };
    link.onclick = function () { if (active()) { R.stop(); T('remind_off'); card('happy', 'وقّفت التذكير', 'لما تحبه يرجع، هتلاقيه في آخر الصفحة.'); refresh(); } else go(); box.scrollIntoView({ block: 'center' }); };
    refresh();
    /* asked at most three times, a week apart; a refusal in the browser is final. Allowing notifications in the browser's settings is not yet a yes to a daily one */
    if (o.levels > 0 && !me.on && !me.off && Notification.permission !== 'denied' && (me.n || 0) < 3 && Date.now() - (me.later || 0) > 7 * DAY) {
      card('happy', 'أفكّرك بكرة في نفس الوقت؟', 'تذكير واحد في اليوم، وتقدر توقّفه في أي وقت.', '<div class="rb"><button type="button" class="yes">فكّرني</button><button type="button" class="no">مش دلوقتي</button></div>');
      box.querySelector('.yes').onclick = go;
      box.querySelector('.no').onclick = function () { set(LS, { later: Date.now(), n: (me.n || 0) + 1 }); draw(''); };
    }
  };
  if (can) {
    ping().catch(function () {}).then(snapshot);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') snapshot(); });
  }
})(self);

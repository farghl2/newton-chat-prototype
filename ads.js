/*
 * Google AdSense for the site. Ads appear only at natural breaks, never while a student is answering:
 *   - the home page, under the subjects
 *   - the end of a level, under the celebration
 * CLIENT is the AdSense publisher ID. SLOT is the ID of a display ad unit (AdSense → Ads → By ad unit → Display ads → data-ad-slot).
 * The AdSense script loads on every page (needed for review); ad spaces appear only once SLOT is set. Nothing runs on localhost.
 */
(function () {
  var CLIENT = 'ca-pub-3229869387551168';
  var SLOT = '';                        // e.g. '1234567890' (from the display ad unit)
  var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var on = /^ca-pub-\d{10,}$/.test(CLIENT) && !local;

  /* adSlot(parent): add one responsive ad at the end of parent */
  window.adSlot = function (parent) {
    if (!on || !/^\d+$/.test(SLOT) || !parent) return;
    var box = document.createElement('div');
    box.className = 'adbox';
    box.innerHTML = '<small>إعلان</small><ins class="adsbygoogle" style="display:block" data-ad-client="' + CLIENT +
      '" data-ad-slot="' + SLOT + '" data-ad-format="auto" data-full-width-responsive="true"></ins>';
    parent.appendChild(box);
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
  };
  if (!on) return;

  var st = document.createElement('style');
  st.textContent = '.adbox{margin:14px 0 4px;text-align:center;min-height:60px}.adbox small{display:block;font:600 11px Cairo,sans-serif;color:#8a99a4;margin-bottom:4px}';
  document.head.appendChild(st);
  var s = document.createElement('script');
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + CLIENT;
  document.head.appendChild(s);
})();

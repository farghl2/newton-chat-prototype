/*
 * Google Analytics 4 for every page of the site (home page, lessons, inertia prototype).
 * Put the property's Measurement ID below (Google Analytics → Admin → Data streams → Web → "G-…").
 * While the ID is empty, or on localhost, nothing is loaded and nothing is sent.
 *
 * Lessons call track(name, params) for:
 *   level_start     a level is opened                 {lesson, subject, level}
 *   level_complete  a level is finished               {lesson, subject, level, stars, mistakes}
 *   review_start    the spaced review is opened       {lesson, subject}
 *   lesson_complete every level of the lesson is done {lesson, subject}
 * No names, emails or answers are sent: only lesson and level numbers.
 *
 * Microsoft Clarity (heatmaps, session replays) is loaded here too, under the same rules:
 * never on localhost. Project "homepage" (nouri.farghl.com) in clarity.microsoft.com.
 * Text masking is set in the Clarity project (Settings → Masking), not in this file.
 */
(function () {
  var GA_ID = 'G-W0Y60TQ3PJ';           // property "Interactive Lessons (farghl2.github.io)"
  var CLARITY_ID = 'zzs6igopl9';        // Clarity project "homepage" (https://nouri.farghl.com)
  var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !/[?&]ga=1/.test(location.search);
  var on = /^G-[A-Z0-9]+$/.test(GA_ID) && !local;

  /* which lesson this page is: "lesson-1-3" → physics 1-3, "eng-1-2" → english 1.2, home page → "home".
     The other subjects are found by the start of the folder name and keep the folder as the lesson ("math-1-1" → math, math-1-1).
     A new subject needs a line in SUBJECTS. */
  var SUBJECTS = {'eng-amma': 'english_amma', 'prog': 'programming', 'math': 'math', 'amma-pure': 'math_pure', 'amma-app': 'math_app', 'ar-amma': 'arabic_amma', 'ar-amma-story': 'arabic_amma', 'ar-bac': 'arabic_bac', 'ar-bac-adab': 'arabic_bac', 'amma-chem': 'chemistry_amma', 'amma3-chem': 'chemistry_sec3', 'amma3-app': 'math_app_sec3', 'amma3-pure': 'math_pure_sec3', 'amma3-phys': 'physics_sec3', 'amma-phys': 'physics_amma'};
  var folder = (location.pathname.match(/\/([^/]+)\/(?:index\.html)?$/) || [])[1] || '';
  var m = folder.match(/^(lesson|eng)-(\d+)-(\d+)$/);
  var other = SUBJECTS[folder.replace(/(-\d+)+$/, '')];
  var page = m ? {subject: m[1] === 'eng' ? 'english' : 'physics', lesson: m[2] + (m[1] === 'eng' ? '.' : '-') + m[3]}
               : {subject: other || (folder === 'inertia' ? 'physics' : 'home'), lesson: folder || 'home'};

  window.track = function (name, params) {
    if (!on) return;
    var p = {subject: page.subject, lesson: page.lesson};
    for (var k in params || {}) p[k] = params[k];
    window.gtag('event', name, p);
  };
  if (local) return;

  if (/^[a-z0-9]+$/.test(CLARITY_ID)) {
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', CLARITY_ID);
    window.clarity('set', 'subject', page.subject);
    window.clarity('set', 'lesson', page.lesson);
  }
  if (!on) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, {subject: page.subject, lesson: page.lesson});
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
  document.head.appendChild(s);
})();

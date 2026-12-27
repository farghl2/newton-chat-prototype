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
 */
(function () {
  var GA_ID = 'G-W0Y60TQ3PJ';           // property "Interactive Lessons (farghl2.github.io)"
  var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !/[?&]ga=1/.test(location.search);
  var on = /^G-[A-Z0-9]+$/.test(GA_ID) && !local;

  /* which lesson this page is: "lesson-1-3" → physics 1-3, "eng-1-2" → english 1.2, home page → "home" */
  var folder = (location.pathname.match(/\/([^/]+)\/(?:index\.html)?$/) || [])[1] || '';
  var m = folder.match(/^(lesson|eng)-(\d+)-(\d+)$/);
  var page = m ? {subject: m[1] === 'eng' ? 'english' : 'physics', lesson: m[2] + (m[1] === 'eng' ? '.' : '-') + m[3]}
               : {subject: folder === 'inertia' ? 'physics' : 'home', lesson: folder || 'home'};

  window.track = function (name, params) {
    if (!on) return;
    var p = {subject: page.subject, lesson: page.lesson};
    for (var k in params || {}) p[k] = params[k];
    window.gtag('event', name, p);
  };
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

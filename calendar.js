// Festival calendar + the date rules that pick a default year/festival/weekend.
// Shared by index.html, app.js (browser: window.CouchellaCal) and the tools
// (Node: require('../calendar.js')). No dependencies.
//
// Add a year as soon as its dates are announced (usually with the lineup,
// ~September–November of the previous year). Each value is the FRIDAY of a
// weekend, YYYY-MM-DD; Coachella has two weekends, Stagecoach one.
(function (root) {
  'use strict';

  var CAL = {
    coachella: {
      2026: ['2026-04-10', '2026-04-17'],
      2027: ['2027-04-09', '2027-04-16']
    },
    stagecoach: {
      2026: ['2026-04-24'],
      2027: ['2027-04-23']
    }
  };
  var FESTIVALS = ['coachella', 'stagecoach'];
  var DAYS = ['friday', 'saturday', 'sunday'];
  // From this month (1-based) on, the default is next year's festivals: the
  // lineup is out by then, and nobody is looking for the past April's sets.
  var NEXT_YEAR_FROM_MONTH = 11;

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  // Local calendar date of `now` as YYYY-MM-DD (string compare = date compare).
  function ymd(now) { return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()); }
  function addDays(dateStr, n) {
    var d = new Date(dateStr + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  // All years that have dates for any festival, newest first.
  function years() {
    var seen = {};
    FESTIVALS.forEach(function (f) { Object.keys(CAL[f]).forEach(function (y) { seen[y] = 1; }); });
    return Object.keys(seen).map(Number).sort(function (a, b) { return b - a; });
  }
  function hasYear(y) { return years().indexOf(+y) !== -1; }

  // Default year: next year from November, else this year; if that year has no
  // dates yet, the newest year that does (but never a future year we lack).
  function defaultYear(now) {
    now = now || new Date();
    var want = now.getFullYear() + (now.getMonth() + 1 >= NEXT_YEAR_FROM_MONTH ? 1 : 0);
    var ys = years().filter(function (y) { return y <= want; });
    return ys.length ? ys[0] : years()[years().length - 1];
  }

  // Number of weekends a festival has in a year (0 = no dates).
  function weekendCount(f, y) { return (CAL[f] && CAL[f][y] || []).length; }

  // Show date for a festival/year/weekend/day, or null if unknown.
  function showDate(f, y, w, day) {
    var fris = CAL[f] && CAL[f][y];
    var i = DAYS.indexOf(day);
    if (!fris || !fris[w - 1] || i === -1) return null;
    return addDays(fris[w - 1], i);
  }

  // Coachella weekend 2 from the Tuesday after weekend 1 (Monday still shows
  // weekend 1, for after-midnight sets and catch-up). 1 when not in that year.
  function defaultWeekend(f, y, now) {
    var fris = CAL[f] && CAL[f][y];
    if (!fris || fris.length < 2) return 1;
    return ymd(now || new Date()) >= addDays(fris[0], 4) ? 2 : 1;
  }

  // Stagecoach from the Monday after Coachella's last weekend, else Coachella.
  function defaultFestival(y, now) {
    var c = CAL.coachella[y], s = CAL.stagecoach[y];
    if (!s) return 'coachella';
    if (!c) return 'stagecoach';
    return ymd(now || new Date()) >= addDays(c[c.length - 1], 3) ? 'stagecoach' : 'coachella';
  }

  // "April 9–11, 2027" for a weekend.
  function rangeLabel(f, y, w) {
    var fri = showDate(f, y, w, 'friday'), sun = showDate(f, y, w, 'sunday');
    if (!fri) return '';
    var fmt = function (d, o) { return new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: 'UTC' }, o)).format(new Date(d + 'T12:00:00Z')); };
    var m1 = fmt(fri, { month: 'long' }), m2 = fmt(sun, { month: 'long' });
    return m1 + ' ' + +fri.slice(8) + '\u2013' + (m2 !== m1 ? m2 + ' ' : '') + +sun.slice(8) + ', ' + y;
  }

  var api = {
    CAL: CAL, FESTIVALS: FESTIVALS, DAYS: DAYS, NEXT_YEAR_FROM_MONTH: NEXT_YEAR_FROM_MONTH,
    years: years, hasYear: hasYear, defaultYear: defaultYear, weekendCount: weekendCount,
    showDate: showDate, defaultWeekend: defaultWeekend, defaultFestival: defaultFestival,
    rangeLabel: rangeLabel, ymd: ymd, addDays: addDays
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CouchellaCal = api;
})(this);

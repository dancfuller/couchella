#!/usr/bin/env node
// Validate every schedule in data/<year>/ with the same rules as tools/import.html.
// Usage: node tools/check-schedules.js      (exit 1 on errors; warnings don't fail)
// A missing file is fine (set times not published yet: the page shows the lineup);
// a data/<year>/ folder for a year calendar.js doesn't know is an error.
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var lib = require('./schedule-lib.js');
var Cal = lib.Cal;

var root = path.resolve(__dirname, '..');
var dataDir = path.join(root, 'data');
var errors = 0, warns = 0;
function err(msg) { console.log('ERROR ' + msg); errors++; }

var dirYears = fs.readdirSync(dataDir).filter(function (d) {
  return /^\d{4}$/.test(d) && fs.statSync(path.join(dataDir, d)).isDirectory();
}).map(Number);
dirYears.forEach(function (y) { if (!Cal.hasYear(y)) err('data/' + y + '/ exists but calendar.js has no ' + y + ' dates'); });
fs.readdirSync(dataDir).forEach(function (f) {
  if (/\.js$/.test(f)) err('data/' + f + ': schedule files belong in data/<year>/');
});

// From November the site defaults to next year; without its dates it stays on this one.
var now = new Date(), wantYear = now.getFullYear() + (now.getMonth() + 1 >= Cal.NEXT_YEAR_FROM_MONTH ? 1 : 0);
if (!Cal.hasYear(wantYear)) {
  console.log('warn  calendar.js has no ' + wantYear + ' dates yet — the site keeps defaulting to ' + Cal.defaultYear());
  warns++;
}

var years = Cal.years().concat(dirYears.filter(function (y) { return !Cal.hasYear(y); }));
years.forEach(function (year) {
  var pending = [];
  lib.keysFor(year).forEach(function (key) {
    var file = path.join(dataDir, key + '.js');
    if (!fs.existsSync(file)) {
      if (Cal.weekendCount(lib.festivalOf(key), year)) pending.push(key.split('/')[1]);
      return;
    }
    var sandbox = { window: {} };
    try {
      vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file });
    } catch (e) {
      err(key + ': does not load — ' + e.message);
      return;
    }
    var sched = (sandbox.window.SCHEDULES || {})[key];
    var issues = lib.validateSchedule(key, sched);
    issues.forEach(function (i) {
      console.log((i.level === 'error' ? 'ERROR ' : 'warn  ') + i.where + ': ' + i.msg);
      if (i.level === 'error') errors++; else warns++;
    });
    if (!issues.length) console.log('ok    ' + key);
  });
  if (pending.length) console.log('--    ' + year + ': no set times yet for ' + pending.join(', ') + ' (lineup placeholder)');
});
console.log('\n' + errors + ' error(s), ' + warns + ' warning(s)');
process.exit(errors ? 1 : 0);

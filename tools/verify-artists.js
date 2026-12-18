#!/usr/bin/env node
// Check that each Spotify artist id in data/artists/<key>.js resolves to an
// artist with the expected name, using Spotify's public oEmbed endpoint (no
// API key). Slow on purpose (DELAY_MS between requests) and resumable: acts
// already marked "verified" are skipped, so re-run after a 429 / interruption.
//
//   node tools/verify-artists.js coachella-2027 [--recheck]
//
// Writes "verified": "<YYYY-MM-DD>" onto matching acts in place, and lists
// mismatches (name differs) and failures for a human to fix by hand
// (set "spotify" and "spotifyManual": true). Needs Node 18+ (global fetch).

const fs = require('fs');
const path = require('path');

const key = process.argv[2];
const recheck = process.argv.includes('--recheck');
if (!key) { console.error('usage: node tools/verify-artists.js <festival-year> [--recheck]'); process.exit(2); }
const file = path.join(__dirname, '..', 'data', 'artists', `${key}.js`);
const DELAY_MS = 1500;

const load = () => {
  const w = {};
  new Function('window', fs.readFileSync(file, 'utf8'))(w);
  return w.ARTISTS[key];
};
// Same formatting as import-lineup.js: rewrite only the per-artist lines.
const save = data => {
  const src = fs.readFileSync(file, 'utf8');
  const head = src.slice(0, src.indexOf('  "artists": [') + '  "artists": ['.length);
  fs.writeFileSync(file, head + '\n' + data.artists.map(a => '    ' + JSON.stringify(a)).join(',\n') + '\n  ]\n};\n');
};
const norm = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const data = load();
  const today = new Date().toISOString().slice(0, 10);
  const todo = data.artists.filter(a => a.spotify && (recheck || !a.verified));
  console.log(`${todo.length} to check (${data.artists.length} acts)`);
  const bad = [];
  let delay = DELAY_MS;
  for (let i = 0; i < todo.length; i++) {
    const a = todo[i];
    const url = 'https://open.spotify.com/oembed?url=' +
      encodeURIComponent('https://open.spotify.com/artist/' + a.spotify);
    let res;
    try { res = await fetch(url); } catch (e) { bad.push(`${a.name}: network error ${e.message}`); continue; }
    if (res.status === 429) {
      const wait = (+res.headers.get('retry-after') || 30) * 1000;
      console.log(`429 — waiting ${wait / 1000}s`); delay *= 2; await sleep(wait); i--; continue;
    }
    if (!res.ok) { bad.push(`${a.name}: HTTP ${res.status}`); await sleep(delay); continue; }
    const title = (await res.json()).title || '';
    if (norm(title) === norm(a.name)) { delete a.mismatch; a.verified = today; }
    else { a.mismatch = title; bad.push(`${a.name}: Spotify says "${title}"`); }
    if (i % 10 === 9) { save(data); console.log(`  ${i + 1}/${todo.length}`); }
    await sleep(delay);
  }
  save(data);
  const ok = data.artists.filter(a => a.verified).length;
  console.log(`verified ${ok}/${data.artists.length}; ${bad.length} need a look:`);
  bad.forEach(b => console.log('  ' + b));
})();

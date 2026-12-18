#!/usr/bin/env node
// Build data/artists/<festival>-<year>.js from a saved LineupScout festival page
// ("Save page as… HTML" in the browser). No dependencies.
//
//   node tools/import-lineup.js <saved-page.html> <festival> <year>
//   e.g. node tools/import-lineup.js "~/Downloads/Coachella 2027 Lineup….html" coachella 2027
//
// What it takes from the page:
//   - JSON-LD `performer` list: name, genres, Spotify/Apple Music links, image.
//   - The visible day-by-day list: which day each act plays and its billing tier.
// LineupScout's written blurbs are NOT copied (they are its own text).
// Re-running overwrites the output file but keeps any `verified` fields and
// manual `spotify` overrides already in it (see tools/CLAUDE.md).

const fs = require('fs');
const path = require('path');

const [src, festival, year] = process.argv.slice(2);
if (!src || !festival || !/^\d{4}$/.test(year || '')) {
  console.error('usage: node tools/import-lineup.js <saved-page.html> <festival> <year>');
  process.exit(2);
}
const html = fs.readFileSync(src, 'utf8');

// ---- 1. JSON-LD performers ------------------------------------------------
let performers = null;
for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
  try {
    const j = JSON.parse(m[1]);
    if (Array.isArray(j.performer)) { performers = j.performer; break; }
  } catch (e) { /* not ours */ }
}
if (!performers) { console.error('No JSON-LD performer list found in the page.'); process.exit(1); }

// ---- 2. Visible text, to get day + tier ------------------------------------
const decode = s => s
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
const text = decode(html
  .replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>/gi, '')
  .replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr|td|span|a)>/gi, '\n')
  .replace(/<[^>]+>/g, ''));
const lines = text.split('\n').map(s => s.trim()).filter(Boolean);

const DAY_RE = /^(Friday|Saturday|Sunday|Thursday|Monday), [A-Z][a-z]+ \d+$/;
const TBA_RE = /^Day to be announced$/;
const TIERS = new Set(['Headliner', 'Main stages', 'Tent headliner', 'On the bill']);
const names = new Set(performers.map(p => p.name));

// The page lists the lineup twice: a compact list, then detailed cards. The
// cards carry the tier. Walk the cards (from the second time the first day
// heading appears) and record the day/tier in force when each name shows up.
const firstDay = lines.findIndex(l => DAY_RE.test(l));
const secondDay = lines.findIndex((l, i) => i > firstDay && l === lines[firstDay]);
if (firstDay < 0 || secondDay < 0) { console.error('Could not find the day-by-day lineup.'); process.exit(1); }

const info = {};
let day = null, tier = null;
for (let i = secondDay; i < lines.length; i++) {
  const l = lines[i];
  if (DAY_RE.test(l)) { day = l.split(',')[0].toLowerCase(); tier = null; continue; }
  if (TBA_RE.test(l)) { day = 'tba'; tier = null; continue; }
  if (/^Sold out|^About /.test(l) && Object.keys(info).length) break;
  if (TIERS.has(l)) { tier = l; continue; }
  if (names.has(l) && !info[l]) info[l] = { day, tier };
}

// ---- 3. Merge with any existing file (keep manual work) --------------------
const key = `${festival}-${year}`;
const outPath = path.join(__dirname, '..', 'data', 'artists', `${key}.js`);
let prev = {};
if (fs.existsSync(outPath)) {
  const sandbox = { window: {} };
  new Function('window', fs.readFileSync(outPath, 'utf8'))(sandbox.window);
  for (const a of (sandbox.window.ARTISTS || {})[key]?.artists || []) prev[a.name] = a;
}

const TIER_CODE = { 'Headliner': 'headliner', 'Main stages': 'main', 'Tent headliner': 'tent', 'On the bill': 'bill' };
const artists = performers.map(p => {
  const links = p.sameAs || [];
  const sp = links.find(u => u.includes('open.spotify.com')) || '';
  const am = links.find(u => u.includes('music.apple.com')) || '';
  const spId = (sp.match(/\/artist\/([A-Za-z0-9]{22})$/) || [])[1] || '';
  const amId = (am.match(/\/artist\/[^/]+\/(\d+)$/) || [])[1] || '';
  const d = info[p.name] || {};
  const old = prev[p.name] || {};
  const a = {
    name: p.name,
    day: d.day || 'tba',
    tier: TIER_CODE[d.tier] || (d.day === 'tba' ? 'headliner' : 'bill'),
    genres: p.genre || [],
    spotify: old.spotifyManual ? old.spotify : spId,      // "" = only a search link exists
    apple: amId,
    image: p.image || '',
  };
  if (old.spotifyManual) a.spotifyManual = true;
  if (old.spotifyManual && old.spotifyName) a.spotifyName = old.spotifyName;
  if (old.verified) a.verified = old.verified;
  if (/ x | b2b /i.test(p.name)) a.b2b = p.name.split(/ x | b2b /i);
  return a;
});

const order = { friday: 0, saturday: 1, sunday: 2, tba: 3 };
const tierOrder = { headliner: 0, main: 1, tent: 2, bill: 3 };
// Stable: keep the poster order within a day.
artists.forEach((a, i) => a._i = i);
artists.sort((a, b) => (order[a.day] ?? 9) - (order[b.day] ?? 9) || a._i - b._i);
artists.forEach(a => delete a._i);

// ---- 4. Write --------------------------------------------------------------
const startDate = (html.match(/"startDate":"(\d{4}-\d{2}-\d{2})"/) || [])[1] || '';
const endDate = (html.match(/"endDate":"(\d{4}-\d{2}-\d{2})"/) || [])[1] || '';
const body = {
  festival, year: +year, startDate, endDate,
  source: 'LineupScout saved page (JSON-LD performers + day list)',
  importedAt: new Date().toISOString().slice(0, 10),
  artists,
};
const lineFor = a => '    ' + JSON.stringify(a);
const out =
`// Generated by tools/import-lineup.js — re-run it rather than hand-editing,
// except for "spotify" overrides (set "spotifyManual": true so re-imports keep them).
window.ARTISTS = window.ARTISTS || {};
window.ARTISTS[${JSON.stringify(key)}] = {
  ${Object.entries(body).filter(([k]) => k !== 'artists').map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n  ')},
  "artists": [
${artists.map(lineFor).join(',\n')}
  ]
};
`;
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, out);

// ---- 5. Report -------------------------------------------------------------
const count = k => artists.filter(a => a.day === k).length;
console.log(`wrote ${path.relative(process.cwd(), outPath)}: ${artists.length} acts ` +
  `(fri ${count('friday')}, sat ${count('saturday')}, sun ${count('sunday')}, tba ${count('tba')})`);
const noDay = performers.filter(p => !info[p.name]).map(p => p.name);
if (noDay.length) console.log(`no day/tier found (defaulted to tba): ${noDay.join(', ')}`);
const noSp = artists.filter(a => !a.spotify).map(a => a.name);
if (noSp.length) console.log(`no Spotify artist id (${noSp.length}): ${noSp.join(', ')}`);

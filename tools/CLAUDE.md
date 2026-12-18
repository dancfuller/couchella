# tools/ — schedule import tooling

Everything here is vanilla and runs without a server or packages:
`import.html` opens straight from disk (`file://`); `check-schedules.js` runs
with plain `node`. Nothing here is loaded by the public site.

## Pieces

- **`schedule-lib.js`** — the only place schedule rules live on the tooling side.
  UMD-ish: `module.exports` under Node, `window.ScheduleLib` in the browser.
  Needs `../calendar.js` (Node `require`s it; the browser must load it first);
  exposed as `lib.Cal`.
  - Keys are `"<year>/<festival>-<day>"` = the path under `data/`. `parseKey`,
    `festivalOf`/`dayOf`/`yearOf`, `keysFor(year)`. There is no fixed key list
    any more: years come from `calendar.js`.
  - `validateSchedule` checks every weekend's `showDate` against
    `calendar.js` (error on mismatch or on a weekend the calendar lacks). A
    *missing* weekend is only a warning: set times come out a weekend at a time
    and the page shows the lineup placeholder meanwhile.
  - `parseTime` is lenient on input (`8:30pm`, `8 p.m.`); stored data must be the
    canonical `"8:30 PM"` form — `validateWeekend` rejects anything else, because
    the day pages' own regex/roll-over logic (`../app.js`) expects it.
  - `showMinute` implements the day pages' roll-over (`ROLLOVER_HOUR` 7) and
    `END_HOUR` 4 mirrors `END`. **These mirror `../app.js`**: change both.
  - `validateSchedule` → `[{level, where, msg}]`. *Errors* = things that break
    rendering or now-playing (bad time, out of order/duplicate start, bad href,
    wrong weekday for `showDate`, missing weekend). *Warnings* = human review
    (no stream link, act ≥ 4 AM, more stages than the grid holds, repeated act).
  - `parsePaste(text, {sourceTz})` — JSON (stages array / `{stages}` / one-weekend
    `{weekends}`) or the plain-text block format. Always sorts acts by show time
    and says so in `notes`. `PT` shifts +3 h.
  - `mergeStages(current, pasted, {keepMissing})` — matches stages by name
    (case-insensitive). Keeps the current `href` when the paste has none; keeps
    unpasted stages (in place) unless `keepMissing:false`.
  - `diffStages` matches acts **by name** within a stage, so a renamed act shows
    as removed + added, and a time change shows as `time`.
  - `serialize(key, sched)` is the canonical file format. It must stay
    byte-stable: committed data files are exactly `serialize(load(file))`, so a
    no-op import produces no git diff. If you change the format, regenerate all
    six files in the same commit.
  - `toText(stages)` is the inverse of the text format ("Put current schedule in
    the paste box").
- **`import.html`** — loads `../calendar.js` + the lib, then appends a
  `<script>` per key for every calendar year and runs `init()` once all have
  loaded or failed. Status per key: `ok`, `new` (no file: set times not
  published yet; importing creates it, show date pre-filled from the calendar)
  or `broken` (loaded but defined nothing: blocks import). Download names the
  file `<festival>-<day>.js`; save it under `data/<year>/`.
  Only rewrites the selected weekend; the other weekend is copied from the
  committed data. Removals (acts or whole stages) are surfaced as warnings, since
  silently losing data is the failure this tool exists to prevent. It never
  writes files — Copy/Download only.
  - The paste is **kept** when you switch schedule/weekend (so "paste first, then
    pick the target" works), but `pastedFor` remembers what it was entered for and
    a warning names the new target until you edit the paste or reload current data.
  - "weekend N missing" is always a warning, so you can build a file one
    weekend at a time.
- **`check-schedules.js`** — for every calendar year (plus any stray
  `data/<year>/` folder, which is an error), runs each existing data file in a
  `vm` sandbox with a fake `window`, validates, exits 1 on any error. Missing
  files are listed as "no set times yet". Also errors on schedule files left in
  `data/` itself, and warns from November when `calendar.js` lacks next year.

- **`import-lineup.js`** — parses a saved LineupScout page into
  `data/artists/<festival>-<year>.js`. Names, genres, Spotify/Apple links and
  images come from the page's JSON-LD `performer` array. Day and tier come from
  the visible text: the page lists the lineup twice (a compact list, then
  detail cards), and only the cards carry the tier, so parsing starts at the
  *second* occurrence of the first day heading. The cards have avatar-initial
  lines ("SG", "AL"…) that aren't acts; only names from the JSON-LD are matched,
  so those are ignored. Re-runs keep `verified` and `spotifyManual` overrides.
- **`verify-artists.js`** — Spotify oEmbed (`open.spotify.com/oembed`, no key)
  per artist id; marks `verified` on a name match (accent/punctuation-
  insensitive), records `mismatch` otherwise. 1.5 s between calls, backs off on
  429, saves every 10, skips already-verified acts. A name match only proves the
  id is *a* same-named artist: generic names (Eli, ear, After, Jazzy) still
  deserve a human look.

## Gotchas

- A data file that throws while loading leaves `window.SCHEDULES[key]` undefined;
  the day page shows a red load-error message, `import.html` lists it under
  "Committed schedules", and `check-schedules.js` reports it.
- Validation of the *other* weekend is not shown while importing (only the target
  weekend's issues), so pre-existing problems there don't block an import — the
  "Committed schedules" panel and `check-schedules.js` still show them.

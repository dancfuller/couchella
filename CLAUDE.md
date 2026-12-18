# Couchella

Static, no-build web app showing **livestream schedules** for Coachella (two
weekends) and Stagecoach, across years (see "Years"). Per-stage set times
across multiple timezones, a live "now playing" indicator, and links to each
stage's livestream; before set times are published, the announced lineup.
Carries 2026 schedules and the 2027 Coachella lineup. Pure vanilla
HTML/CSS/JS — no framework, no bundler, no dependencies, no package.json.

## Running / deploying

- **Run locally:** open any `.html` file directly in a browser, or serve the
  folder (`python -m http.server`) and visit `index.html`. There is no build step.
  Opening from `file://` must keep working — load data with `<script src>`,
  never `fetch()`.
- **Deploy:** push to `main`. The repo (`github.com/dancfuller/couchella`) is
  served by GitHub Pages at `https://dancfuller.github.io/couchella/`; the live
  site is whatever is on `main`. No CI, no artifacts — the committed files *are*
  the site. Confirm a deploy with
  `gh api repos/dancfuller/couchella/pages/builds/latest` (status `built`,
  commit = your SHA).

## File layout

```
index.html                 Day picker / landing page. Toggles festival
                           (Coachella ↔ Stagecoach) and weekend (1 ↔ 2), has
                           a year switcher, links to day pages with ?w= (and
                           ?y= for a non-default year).

calendar.js                Festival dates per year + the default-year/
                           festival/weekend rules. Shared by index.html,
                           app.js and tools/. See "Years".

friday.html                Coachella day pages — thin shells (~1 KB): <title>,
saturday.html              header (logo + day colour), <body data-schedule=
sunday.html                "coachella-<day>">, then calendar.js and app.js
                           (which loads the year's data). See "Day pages".

stagecoach-friday.html     Stagecoach day pages — same shell, data-schedule=
stagecoach-saturday.html   "stagecoach-<day>", no weekend label.
stagecoach-sunday.html

app.css                    All day-page styling (shared by the six pages).
app.js                     All day-page logic (shared by the six pages).

data/<year>/<festival>-<day>.js
                           Schedule data, one file per festival day per year
                           (both Coachella weekends in one file). Absent until
                           set times are published. Generated format — edit
                           with tools/import.html. See "Schedule data".

data/artists/<fest>-<year>.js
                           Per-year artist list (day, tier, genres, Spotify /
                           Apple Music ids). Day pages show it as the lineup
                           placeholder. See "Artist data".

tools/import-lineup.js     Builds data/artists/*.js from a saved LineupScout page.
tools/verify-artists.js    Checks Spotify ids resolve to the right name (slow,
                           resumable).

tools/import.html          Open from disk: paste a schedule, see errors + a diff
                           vs committed data, copy/download the new data file.
tools/schedule-lib.js      Parse / validate / merge / diff / serialize (shared by
                           import.html and check-schedules.js).
tools/check-schedules.js   `node tools/check-schedules.js` — validates all data.
tools/CLAUDE.md            Internals of the import tooling.

couchella-logo.svg         Wordmark logos (rendered white via `filter:invert(1)`).
stagecouch-logo.svg

TODO.md                    Forward-looking ideas (companion-app features +
                           refactors). Not a work queue for the current tool.
```

## Day pages: shared app.css + app.js

The six day pages share one stylesheet (`app.css`) and one script (`app.js`).
Change layout, styling, clock, timezone or now-playing logic **there**, not in
the pages. A page holds only what really differs:

- `<title>` and the `.top` header markup: logo, day colour on `#day-title`, and
  (Coachella only) the `#wk-label` span. The header markup is still repeated in
  all six pages, so a header *markup* change means editing six files. The
  timezone options are *not* in the markup: `app.js` builds them from `TZ_OPTS`.
- `<body data-schedule="<festival>-<day>">`: the only config (no year: that
  comes from `?y=` or `calendar.js`). `app.js` reads it as `DAY_KEY` and takes
  the festival from the prefix.
- `<script src="calendar.js">` followed by `<script src="app.js">`, in that
  order, at the end of `<body>`. `app.js` then appends `<script>` tags for
  `data/<year>/<key>.js` and `data/artists/<festival>-<year>.js` and renders in
  `main()` once both have loaded or failed (still plain `<script src>`, so
  `file://` works). The header's year is `<span id="year">`, filled by `app.js`,
  which also sets `document.title`.

Per-festival differences live in `FESTIVALS` at the top of `app.js`: `weekends`
(two weekends + "Weekend N" label, or always `W=1`), `rowSplit` (Coachella: 4
stages in row 1, rest + clock in row 2; Stagecoach: one row of all stages +
clock) and `abbrev` (mobile tab names). The one CSS difference, Stagecoach's
3-column grid, is keyed off `body[data-schedule^="stagecoach-"]` in `app.css`.

**Adding a day page or festival:** copy a shell, change title/header/
`data-schedule`; for a new festival also add a `FESTIVALS` entry in `app.js`,
its dates in `calendar.js`, and a grid rule in `app.css` if its column count
differs.

## Years

- **`calendar.js`** is the one list of festival dates: `CAL[festival][year] =
  [Friday of each weekend]`. Add a year as soon as its dates are announced
  (usually with the lineup, ~Sep–Nov of the year before). Show dates are derived
  from it (`showDate(f, y, w, day)`); the validator requires every data file's
  `showDate` to match it.
- **Default year** (`defaultYear`): next year from **November**
  (`NEXT_YEAR_FROM_MONTH`), else this year; if that year has no dates yet, the
  newest year that does. `check-schedules.js` warns when the wanted year is
  missing from the calendar.
- **Defaults within a year** are derived from the dates (no constants to keep in
  sync): Coachella weekend 2 from the Tuesday after weekend 1
  (`defaultWeekend`); Stagecoach from the Monday after Coachella's last weekend
  (`defaultFestival`). For 2026 these equal the old hard-coded 2026-04-14 /
  2026-04-20 cutovers.
- **Past years** are reached with `?y=` (the day picker's year switcher, and the
  "<Festival> <prev year> <Day> schedule →" link on a placeholder page). Links
  carry `?y=` only for a non-default year, so current-year bookmarks roll over to
  the next year in November. Day pages' "Day Picker" link keeps a non-default
  `?y=`. The year is never stored in `localStorage`, and saved weekend/festival
  picks are only written and read in the default year.
- **What a day page shows** for (year, weekend): the schedule if
  `data/<year>/<key>.js` has that weekend; else the **lineup placeholder** from
  `data/artists/<festival>-<year>.js` (that day's acts by tier, poster-style,
  each linking to Spotify, plus day-TBA acts; a note that set times usually come
  out the morning the stream starts); else a "set times aren't out yet" message.
  Both non-schedule modes set `body.lineup-mode` and link to the previous year.
  Set times arrive a weekend at a time, so a file with only weekend 1 is valid:
  weekend 2 keeps showing the placeholder.

Everything is plain `<link>`/`<script src>`, so `file://` still works.

## Schedule data

- One file per festival day per year: `data/2026/coachella-friday.js` …
  `data/2026/stagecoach-sunday.js`. The key is the path without `data/` and
  `.js`: `"2026/coachella-friday"`. Each assigns
  `window.SCHEDULES[key] = {weekends: {"1": {showDate, stages}, "2": …}}`,
  stages = `[{stage, href, acts: [["8:30 PM", "Artist"], …]}]`. JSON-style
  double-quoted strings — apostrophes in names need no escaping.
- **Times are Eastern (ET) wall-clock**, acts in time order; 12:00–6:59 AM acts
  belong to the previous evening. The weekday/date label is derived from
  `showDate` — there is no separate label to keep in sync.
- `href: ""` = no Watch button (validator warns).
- **Updating a schedule:** open `tools/import.html` from disk → pick schedule +
  weekend → paste (plain text or JSON; PT sources can be converted) → fix any
  errors, read the diff (removals are called out) → Download/Copy over
  `data/<year>/<festival>-<day>.js` (a new year's first import creates the
  file; make the `data/<year>/` folder) → `node tools/check-schedules.js` →
  `git diff` → commit + push.
  Pasting one weekend never touches the other; stages missing from the paste are
  kept unless you untick that option.
- **Never hand-merge schedule data into the HTML pages** — there is none there
  any more. If a data file fails to load, the page shows a red "Schedule data
  failed to load" message instead of rendering.
- Dates shown anywhere (day picker buttons, placeholder titles) come from
  `calendar.js`; a schedule's own `showDate` must match it.

## Artist data

- The lineup is announced months before set times, so the day pages show it as
  a placeholder until then (see "Years"). Also groundwork for the companion
  features in `TODO.md` (#2–#4); per-artist lookups get throttled, so artist
  data is collected early and committed.
- `data/artists/<festival>-<year>.js` assigns `window.ARTISTS[key] =
  {festival, year, startDate, endDate, source, importedAt, artists: [...]}`.
  Each artist: `name`, `day` (`friday`…/`tba`), `tier`
  (`headliner`/`main`/`tent`/`bill`, from poster billing), `genres`, `spotify`
  (22-char artist id; `""` = none, use a search link), `apple` (numeric id or
  `""`), `image`, optional `b2b` (member names for "A x B" sets), `verified`
  (date the Spotify id was confirmed), `mismatch` (name Spotify returned when it
  differed), `spotifyManual` (hand-fixed or hand-accepted id that re-imports
  keep), `spotifyName` (the profile's name on Spotify when it legitimately
  differs, e.g. BOLO → "BOLO THE DJ").
- YouTube and lyrics searches need no stored data — build them from `name`.
- **Refresh:** save the LineupScout festival page from a browser ("Save page
  as… HTML"), then `node tools/import-lineup.js <page.html> coachella 2027`,
  then `node tools/verify-artists.js coachella-2027`. Don't copy LineupScout's
  written blurbs into the repo; the importer deliberately skips them.

## How a day page works (`app.js`)

All logic lives in one IIFE in `app.js`. Key pieces:

- **Data** — `SCHEDULE_KEY` = `<year>/` + `data-schedule` picks
  `window.SCHEDULES[key]` (from the `data/` script `app.js` loaded) and builds
  `STAGES`/`SHOW_DATES`/`DATES` per weekend; no schedule for the weekend →
  `renderPlaceholder()`. A data file that loads but defines nothing gets the
  red error message instead (a *missing* file is normal). All
  interpolated strings go through `esc()` (which escapes quotes, so hrefs are
  attribute-safe).
- **Year/weekend selection** — `?y=` if it's a calendar year, else
  `Cal.defaultYear()`. `?w=1|2` (every day-picker link carries it), else by
  today's date via `Cal.defaultWeekend` (see "Years"). Day pages
  deliberately do **not** read `localStorage` for this — a remembered choice
  used to pin bookmarks to the wrong weekend. The header shows "Weekend N"
  (`#wk-label`). Stagecoach (`FESTIVALS.stagecoach.weekends:false`) is always `W=1`.
- **Day picker defaults** (`index.html`) — only explicit clicks are saved
  (`weekend`/`festival` + `weekendAt`/`festivalAt` timestamps) and they expire
  after `PICK_TTL` (12 h). Otherwise festival and weekend come from the date
  via `calendar.js`; a past year starts at Coachella weekend 1. Festivals with
  no dates that year are hidden.
- **Timezones**: the `TZ_OPTS` list (`[tz, label]`) builds the dropdown and
  `SUPPORTED_TZ`. Authored ET times are
  turned into a UTC instant (`edtStringToUTC`, anchored at `SHOW_DATE` 04:00Z =
  midnight ET) then formatted into the viewer's chosen tz. Choice persists in
  `localStorage.tz`. After-midnight times (h < 7) roll into the next day.
- **Now-playing** — runs only on the actual show date (`isShowDay`). An act is
  `.now-playing` from its start until 20 min before the next act (`PLAY_BUF`),
  `.next-up` for 10 min before it starts (`NEXT_BUF`); last act is capped at
  4:00 AM ET (`END`). In gaps, a dashed `.now-marker` shows above the next act
  (not before a stage's first act — deliberate). Recomputes every 30 s. Assumes
  acts are in time order — the validator enforces it.
- **Mirrored rules** — the 7 AM roll-over, 4 AM `END`, and the grid capacity
  (Coachella 7 stages, Stagecoach 2) also live in `tools/schedule-lib.js`
  (`ROLLOVER_HOUR`, `END_HOUR`, `MAX_STAGES`). Change both sides together. The
  grid capacity follows from `FESTIVALS[...].rowSplit` in `app.js` and the grid
  columns in `app.css`.
- **Responsive layouts** — three distinct modes:
  - Desktop grid (`.grid-wrap`) with per-column **autofit** that shrinks type via
    `fit-1`…`fit-7` classes (`FIT_MAX`) until each column's acts fit vertically.
    If a column still overflows at `fit-7` it gets `fit-scroll` (scrolls) — acts
    must never be clipped by `.col{overflow:hidden}`. Autofit re-runs on resize,
    tz change, and whenever `update()` changes now-playing classes
    (`refitIfLiveChanged`), since bold/bullet styling can wrap names.
    `autofit()` first runs `fitHeader()` — shrinks `.title` 2px at a time until it
    is one line (a wrapped title used to eat up to ~240px of grid height) — and
    `fitClock()` — scales `#clk` down from `CLK_MAX` (98px) to its column width,
    measured with the widest time "12:59" so AM/PM never clips. Both clear their
    inline sizes on mobile portrait/landscape, whose CSS sizes apply instead. At
    769–1200px wide the header controls (`.meta`/`.tz-btn`/`.back`) are compact.
  - Mobile portrait (`.mob-outer`, ≤768px): one stage panel at a time with a
    swipeable tab nav and its own large clock.
  - Mobile landscape (orientation + max-height:500px): a compact "billboard"
    that reuses the desktop grid.

## Conventions

- **Vanilla only.** No npm, no frameworks, no external CDNs. Keep it dependency-free.
  (`tools/check-schedules.js` uses plain Node with no packages.)
- **Commit straight to `main`** and push. Do not open PRs (project workflow).
- **Before committing data changes** run `node tools/check-schedules.js`; it must
  report 0 errors.
- Logos are SVG wordmarks shown white via `filter: invert(1)`; keep that when
  adding logo usages.
- Keep logo SVGs vector-only. Inkscape traces keep their source bitmap as an
  embedded `<image>` (hidden or off-canvas) — delete it before committing.
  `stagecouch-logo.svg` was 694 KB from two such leftovers; it's ~22 KB without.
- Update this file in the same commit when you change how something works (e.g.
  the shared `app.css`/`app.js` split, the timezone anchor, or now-playing windows).

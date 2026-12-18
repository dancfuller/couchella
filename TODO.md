# TODO

Forward-looking items not yet scheduled.

## Companion-app features

These appear to be festival-companion-app features (separate scope from the
current cut-review tool); move to that project's repo once it has one.

### 1. Backend: pre-schedule artist lists per year

Allow a list of artists to be associated with a given year before the full
schedule is available. Coachella lineups are announced in the fall of the
prior year (2026 lineup announced September 2025), so the artist list exists
months before set-times are published.

**Started (2026-12-18):** Coachella 2027 is in `data/artists/coachella-2027.js`
(157 acts, day + tier + Spotify/Apple ids), built by `tools/import-lineup.js`.
The day pages show it as a "lineup only, no set times yet" placeholder
(2026-12-18). Still to do: Stagecoach 2027 (announced; save its LineupScout
page and run the importer, then the Stagecoach 2027 pages show it too).

### 2. Background enrichment per artist

With the artist list from #1, launch background tasks that surface, per
performer:
- Spotify link
- YouTube search results
- Lyrics search

### 3. Touch-friendly link icons under each performer

Icons from #2 displayed below each performer, sized large enough for touch
devices. Layout will likely differ between desktop (landscape) and mobile
(portrait) — finalize when getting to implementation.

### 4. Lyrics search

Search hits Google with: `<artist name> lyrics <user-typed snippet>`.

UI varies by mode:
- **Desktop:** combobox (dropdown + autocomplete) next to the clock. Top entries
  are the artists currently playing across all stages.
- **Mobile:** combobox next to the clock, **pre-filled** with the current
  performer at the stage the user has open. Otherwise behaves like desktop.

## This-repo refactors

### 5. Dedupe the day files — done 2026-12-18

All six day pages now load a shared `app.css` + `app.js` and keep only their
title, header and `data-schedule` key (see CLAUDE.md "Day pages"). URLs are
unchanged. Possible follow-ups:
- The `.top` header markup is still repeated in the six shells; `app.js` could
  build it (logo, day colour) from `FESTIVALS` too.
- Collapsing to a single page (`day.html?f=coachella&d=friday`) would make #6
  easier, but would need redirects for the existing URLs.

### 5a. Rename to "Couchella" — done 2026-12-18

Repo is now `dancfuller/couchella`; site moved to `dancfuller.github.io/couchella/`.
The old `/couchella2026/` Pages URL is not redirected by GitHub.

### 6. Multi-year support — done 2026-12-18

`calendar.js` holds each year's dates; schedules live in `data/<year>/`; pages
take `?y=` (default: next year from November) and the day picker has a year
switcher. See CLAUDE.md "Years". Each new year needs only its dates in
`calendar.js`, its lineup in `data/artists/`, and set times via the importer.

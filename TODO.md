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
Still to do: Stagecoach 2027 once announced, and a "lineup only, no set times
yet" view.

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

### 5. Dedupe the three day files

friday.html, saturday.html, sunday.html each carry the full CSS + JS; nearly
every change triples into "updating Friday, Saturday, and Sunday." Candidate
approaches: extract shared CSS/JS into static assets (e.g. `app.css`, `app.js`)
loaded by each day file and keep only the day-specific STAGES data inline; or
collapse to a single page that swaps data based on a query param / hash.

The same duplication now exists across the Stagecoach day files
(stagecoach-friday/saturday/sunday.html), making the case stronger.

### 5a. Rename to "Couchella" — done 2026-12-18

Repo is now `dancfuller/couchella`; site moved to `dancfuller.github.io/couchella/`.
The old `/couchella2026/` Pages URL is not redirected by GitHub.

### 6. Multi-year support

When 2027 and later schedules are available, the app should accommodate them
without a per-year fork. Candidate approach: year-aware routing
(e.g. `/2026/friday`, `/2027/friday`) with schedule data in JSON files keyed
by year + day.

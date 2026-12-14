# Status

Last updated: 2026-12-11. Keep this short. Update it at the end of each work session.

## Where things are

- Git: `main` includes the 2026-12-09 all-theme check fixes and `THEMES.md` (`fix/theme-states` fast-forwarded into it at `e625470`, then this docs update), pushed to `origin`. The `fix/theme-states` branch has been deleted locally and on `origin`. 2026-12-11: pull requests #1 (`fix/uv-rate-limit`) and #2 (`fix/theme-select-options`) are both merged into `main` on GitHub. Both branches and the `.claude/worktrees/fix-theme-select` worktree were then deleted (locally and on `origin`), so `main` is the only branch on `origin`. Locally there is also `claude/objective-stonebraker-c30c81`, the worktree branch of another session (caching island-wide weather sources), not merged.

## Done

- **Theme system:** a Theme dropdown fixed top right, persisted in `localStorage`. 19 options (the original `apple` plus all 18 ideas from the original list), in selector order:
  apple (the original look, the default), clear-sky, midnight-observatory, glassmorphism, retro-terminal, paper-almanac, swiss-minimal, neo-brutalist, pastel-soft, aurora, storm-front, solarized-warm, tropical-sunset, nordic-frost, newspaper-forecast, cyberpunk-neon, cockpit-hud, high-contrast, adaptive.
  - `adaptive` (Adaptive Weather) follows the selected location's condition and the Singapore time: `frontend/src/adaptiveSky.ts` sets `data-sky` on `<html>` (day-fair, day-cloud, rain, storm, night) and `themes/adaptive.css` swaps the palette. It only reads data and never changes it.
  - Files: `frontend/src/theme.ts`, `components/ThemeSelector.tsx`, `themes/*.css` (one per theme except apple/clear-sky/midnight-observatory), `main.tsx` imports, extra fonts in `frontend/index.html`.
  - Apple, Clear Sky and Midnight Observatory CSS lives at the bottom of `frontend/src/index.css`; the rest are in `themes/`.
- Existing data, map, add-location flow, refresh behaviour and backend API were left unchanged by the theme work.
- **SQLite MCP server** (dev tooling, not part of the app): `.mcp.json` registers `sqlite` = `uvx --with "mcp<2" mcp-server-sqlite --db-path backend/weather.db`. Needs `uv`. Tools: `read_query`, `write_query`, `create_table`, `list_tables`, `describe_table`, `append_insight`; it can change the db (`npm run reset` recovers). Each person approves it once (stored in `.claude/settings.local.json`).
  - Why not `npx mcp-sqlite`: its `sqlite3` native addon fails to install on Windows without the VS C++ build tools.
  - Why `--with "mcp<2"`: `mcp-server-sqlite` is the archived reference server and leaves `mcp` unpinned; with `mcp` 2.x it crashes on start (`'Server' object has no attribute 'list_resources'`).

- **`sg-weather-api` Claude skill** (dev tooling, not part of the app): `.claude/skills/sg-weather-api/` with `SKILL.md` (hosts, v1/v2 differences, rate limits, how `weather.ts` matches stations/areas/regions, gotchas, how to add a source), `references/endpoints.md` (response shapes from live calls on 2026-12-11, including unused `four-day-outlook`, lightning and WBGT) and `scripts/probe.mjs` (prints an endpoint's response shape, one request at a time). **Not tracked by git:** `.gitignore` ignores all of `.claude/`.
  - Found while writing it: the README listed the 24-hour forecast as v1 `/v1/environment/24-hour-weather-forecast`, but `weather.ts` uses v2 `twenty-four-hr-forecast`. Lightning and WBGT are at `/v2/real-time/api/weather?api=lightning|wbgt`, not their own routes.
  - 2026-12-11: README "External API Reference" fixed (committed on `fix/uv-rate-limit`, merged into `main` with PR #1): all 11 endpoints the app calls (UV, PSI, PM2.5 added; 24-hour now v2; 4-day noted as the v1 host), lightning/WBGT as not used, a rate-limit section, and the API key set via `.env` instead of POSIX `export`. Left alone: Feature Task 5 still says the 24-hour and 4-day endpoints are both v1 (course task text).
- **`chrome-devtools` Claude skill** (dev tooling): `.claude/skills/chrome-devtools/SKILL.md`, calls the Chrome DevTools MCP server through MCPorter (`mcporter call chrome-devtools.<tool>`). The server is registered in `config/mcporter.json` (untracked, not gitignored). Checked on 2026-12-11 with MCPorter 0.18.0 and `chrome-devtools-mcp@latest`: navigate, snapshot, screenshot, network requests, console, new/close page and Lighthouse all work.
  - Differs from the course text on purpose: the current server needs `pageId` on every tool except `list_pages`/`new_page`, and only writes files inside the OS temp folder (a relative `filePath:"dashboard.png"` is refused). `allowed-tools` uses Claude Code's names, `Bash(mcporter:*), PowerShell(mcporter:*)`, not `shell`.

## Not themed yet

Nothing left from the original 18-idea list. Add new ideas here.

## Known gaps / unverified

- 2026-12-09: every theme was checked at 1280×800 for the add-location form and its error, the hero error banner, "No matches", the empty state and the fullscreen map. The findings and fixes are in `THEMES.md` (Testing status). Still not checked in non-Apple themes: the "Loading locations…" state, the "Location added, but weather could not load" message (same banner styling), narrow widths, and hover/focus states.
- Narrow window: the "33°" in the 4-day forecast looked clipped in the preview at a small width; not investigated (may affect all themes).
- In Retro Terminal and Paper Almanac the Theme selector can overlap the "Home" label on the hero at narrow widths.
- Themes rely on attribute selectors over Tailwind class names (see `docs/DECISIONS.md`), so they are fragile to component class changes.
- Stale-refresh store logic has no automated test (no jsdom or testing-library installed). It was checked in the browser with a mocked API: stale locations are refreshed one at a time in order, fresh ones are skipped, and a failed refresh keeps the saved data. A bug where a later successful refresh cleared the "could not be updated" banner was found and fixed on 2026-12-03 (`load(keepError)` in `store.tsx`); re-checked in the browser with the failing location first, middle and last, and with no failure.
- Adaptive Weather: the day-fair, rain, storm and night skies were checked by forcing `data-sky` by hand, because live data only gave day-cloud while testing. The condition-to-sky mapping (`skyFor`) has no unit test yet.
- High Contrast: checked at 1280px wide; it looks cramped in a ~535px pane (large type). Not audited with a contrast checker or a screen reader, so the WCAG AAA claim is unverified.
- Google Fonts: all theme fonts load up front (about 20 families). Could load per theme.
- Security review, 2026-12-11 (today's retry, cache branch, theme fix and dev tooling). App code: no issues. Open items, not changed:
  - The `chrome-devtools` skill's `allowed-tools: Bash(mcporter:*), PowerShell(mcporter:*)` pre-approves every `mcporter` command, including `call --stdio <any command>` and `--header` with env-var expansion. The user chose to keep it (course setup).
  - `.claude/settings.local.json` has `"enableAllProjectMcpServers": true`, so any server added to `.mcp.json` (for example by a pull) starts without approval; `enabledMcpjsonServers: ["sqlite"]` would be enough.
  - The Portless proxy listens on `0.0.0.0:1355` and the API has no auth: `GET /api/locations` answered 200 through this machine's LAN address. Reachability from other devices depends on Windows Firewall (not tested).
  - Unpinned dev servers: `npx -y chrome-devtools-mcp@latest` (`config/mcporter.json`) and `mcp-server-sqlite` (`.mcp.json`).
  - Fixed: `.claude/skills/sg-weather-api/scripts/probe.mjs` now sends `WEATHER_API_KEY` only to `https://*.data.gov.sg`.
- No ESLint config or script, empty Husky pre-commit hook (Prettier is set up, see Recent changes 2026-12-14). `npm test`: 26 passed, and `npx tsc --noEmit -p frontend` is clean (2026-12-03). The theme work itself has no automated tests. 2026-12-11, after the rate-limit retry change: `npm test` 29 passed, type check clean. Sandboxed agents may see 4 API tests fail with `connect EACCES 127.0.0.1`; that is a sandbox limit on localhost connections, not a bug. Report it as "could not run in this sandbox".

## Weather and map work committed together with the themes

The same commit also holds changes the theme work did not make, which were already in the working tree: backend (`DELETE /api/locations/:id`, a `weather_error` field on create, `weather.ts` changes with new tests), frontend (stale-weather refresh in `store.tsx` and `weatherAge.ts`, map components, `WeatherIcon.tsx`, delete button on sidebar cards, `format.ts`) and `vitest.config.ts` (frontend tests included). They were not reviewed as part of the theme work, and they change the backend API, so review that part separately. They were committed together as a single commit at the user's request, not because the changes depend on each other.

## Next

1. Review the weather/API changes that were committed with the themes (`DELETE /api/locations/:id`, `weather_error` on create). They were not made in the theme work and have not been reviewed beyond a read-through and tests.
2. Add a unit test for `skyFor` in `adaptiveSky.ts`, and decide whether to build more theme ideas.
3. Add ESLint config, and wire up the pre-commit hook (for example `prettier --check` on staged files), if wanted.

## Recent changes

- 2026-12-14: set up Prettier (already a devDependency, `3.8.3`, so nothing new installed). One config at the root, `.prettierrc.json`: `printWidth` 100, single quotes, semicolons, trailing commas, `endOfLine: auto` (the Windows checkout has CRLF working files; `auto` keeps whatever a file has, so no line-ending churn). `.prettierignore` skips `backend/drizzle/` (generated) and `package-lock.json`; Prettier 3 also skips everything in `.gitignore`. New script `npm run format` (`prettier --write .`) formats the whole repo: frontend, backend, scripts, root configs and Markdown. The first run reformatted 18 files, layout only (line wrapping, `scripts/dev.mjs` from 4-space/double quotes to the project style, Markdown table padding, `<!doctype html>`); no Tailwind class or CSS selector changed. After it: `npm test` 29 passed, both type checks clean, `npm run build -w frontend` succeeds. Not checked in a browser: the dev server was not running and the CSS changes are whitespace only. Nothing enforces formatting yet (no check script, empty pre-commit hook).
- 2026-12-11: merged both pull requests on GitHub. #2 (Theme dropdown fix) went in first as merge commit `00984e9`, with no conflicts. Then `main` was merged into `fix/uv-rate-limit` (`44ff711`): the only conflict was in `docs/STATUS.md` and it kept both sides. #1 (rate-limit retry) was merged as `be3b9a2`. On the merged result `npm test` 29 passed and both type checks (frontend, backend) are clean. The dev server now runs from `main`, and the browser shows both locations and the fixed dropdown colours.
- 2026-12-11: used the `chrome-devtools` skill on the running app: page, `/api/locations` calls and auto-refresh all fine; console shows only a `/favicon.ico` 404, an outdated React Grab warning and "form field should have an id or name" (2 fields). One refresh returned `uv_index: null` while the UV endpoint was up; the next refresh filled it (5), so it looked like a one-off source failure. Adding Changi (1.3644, 103.9915, location id 7) through the form with the skill also came back with `uv_index: null`, so UV has been empty on 2 of 3 refreshes today: probably not a one-off. **Cause found (2026-12-11):** data.gov.sg allows 6 v2 calls per 10 s without an API key, and one refresh makes 10. Replaying a refresh's calls: the first 6 succeed, UV (7th) gets HTTP 429 on all 4 tries because `fetchJson()`'s retries only span 6 s (1+2+3), then PM2.5 needed its 4th try. So UV, and sometimes PSI/PM2.5/24-hour, can come back `null` on any refresh. **Fixed (user approved):** `fetchJson()` now waits 10.5 s on a 429 and retries up to 3 attempts (see `docs/DECISIONS.md` #10), with 3 new tests in `weather.test.ts`. Checked live: both locations refreshed with UV 5, PSI and PM2.5 filled; the UI shows UV 5 "Moderate". A refresh now takes ~11 s (two back to back: 11 s and 22 s). Committed on branch `fix/uv-rate-limit` as `d22e749`; merged into `main` with pull request dannylim2017/weather_starter#1.
  - Starting `npm run dev` from the Claude desktop app's preview launcher (`.claude/launch.json` "dev") hung twice: Portless proxied to the port but `server.ts` never called `listen` and printed nothing. The same command in a normal terminal was up in a few seconds. Not investigated further; run the dev server from a terminal.
- 2026-12-11: added the `chrome-devtools` project skill (see Done). Not committed; `.claude/` is gitignored.
- 2026-12-11: added the `sg-weather-api` project skill under `.claude/skills/` (see Done). Not committed; `.claude/` is gitignored.
- 2026-12-11: fixed the open Theme dropdown list being unreadable in the 10 dark themes, Apple included (reported in Storm Front): `ThemeSelector.tsx` forced every `<option>` to dark text (`[&>option]:text-slate-900`) with no background, and the browser draws the native list on a dark canvas when `color-scheme` is dark. Removed that class; `index.css` now gives `option` the system colours `Canvas`/`CanvasText`, which follow each theme's `color-scheme`. Checked in the browser in all 19 themes: computed option colours are white on #121212 in dark themes and black on white in light themes (contrast 18.7 and 21); the list itself was checked visually as an in-page listbox in Storm Front, Paper Almanac and Apple (the OS popup does not show in screenshots). `npm test` 26 passed, type check clean. Committed on branch `fix/theme-select-options` (from `main`); merged into `main` with pull request dannylim2017/weather_starter#2.
- 2026-12-11: added the `sqlite` MCP server in `.mcp.json` (see Done). `claude mcp get sqlite` reports Connected. Committed on `main` as `42f0ff5` (with a one-line comment added to `frontend/src/api.ts`) and pushed to `origin`.

- 2026-12-09: merged `fix/theme-states` into `main` (fast-forward, no pull request) and pushed `main` to `origin`. `npm test` 26 passed and type check clean on `main` after the merge. Deleted the `fix/theme-states` branch locally and on `origin`.
- 2026-12-09: committed the all-theme check fixes as `ac036c3` on `fix/theme-states` and pushed the branch to `origin`.
- 2026-12-09: checked the add-location form, error and empty states and the fullscreen map in all 19 themes. Fixed: unreadable error text and an invisible fullscreen close button in the 9 light themes, pink sea in Nordic Frost's map. Two component bugs that affected every theme, Apple included: the Latitude/Longitude inputs overflowed the form (`min-w-0` added in `AddLocationForm.tsx`), and the Theme selector (`z-[1000]`) covered the fullscreen map's close button (overlay raised from `z-50` to `z-[1100]` in `MapFullscreen.tsx`, so the selector is hidden while the map is fullscreen). `npm test` 26 passed, type check clean.
- 2026-12-03: fixed the stale-refresh banner being cleared by a later successful refresh (`ec0391f`, committed).
- 2026-12-03: added `AGENTS.md`, `docs/STATUS.md`, `docs/DECISIONS.md`.
- 2026-12-03: pushed the docs commit to `origin/fix/stale-weather`; disabled the `upstream` push URL.
- 2026-12-03: committed the theme work together with the earlier weather/map changes (one commit, `d98aafa`).
- 2026-12-03: merged `fix/stale-weather` into `main` (fast-forward), pushed `main` to `origin`, deleted the branch.
- 2026-12-03: finished themes 14–18 (Newspaper Forecast, Cyberpunk Neon, Cockpit HUD, High Contrast, Adaptive Weather).
- 2026-11/12: theme selector and the first 14 themes .

# Decisions

One short entry per non-obvious choice: what, why, and what it costs. Newest at the bottom. Don't record things the code or git history already makes obvious.

## 1. Themes restyle existing classes instead of changing components

- **Decision:** a theme is a CSS file that overrides the existing Tailwind classes with attribute selectors (for example `[data-theme='x'] [class*='bg-white/[']`), not a rewrite of the components or a set of Tailwind theme tokens.
- **Why:** the request was to keep the existing data, map, add-location flow and refresh behaviour unchanged, and to save the current look as a theme. Overriding from CSS means zero component edits, so the original look (`apple`) is guaranteed untouched, and each new theme is one self-contained file.
- **Cost:** it depends on the components' class names. Changing `text-white*`, `bg-white/*`, `border-white/*`, `bg-black/*` or `uppercase` in a component can break every theme without any error.
- **Alternative if it hurts:** move component colours into CSS variables (`--card`, `--text`, ...) and have themes only set variables. This touches every component, so it was deferred.

## 2. `apple` is the original look and the default

- **Decision:** the design that existed before the theme work is saved as the theme `apple`, and it is the default. Its only variable is `--app-background`; the rest of its look is the components' own Tailwind classes.
- **Why:** the user asked for the current design to be saved as a theme named "apple". Leaving the components alone makes it identical to before.

## 3. Page background goes through `--app-background`

- **Decision:** `body` uses `background: var(--app-background)`, and each theme sets that variable.
- **Why:** the background is the one thing every theme changes completely, and a variable keeps `body` rules in one place.

## 4. One CSS file per theme, imported in `main.tsx`

- **Decision:** from Glassmorphism on, each theme is its own file under `frontend/src/themes/`. The first three (Apple, Clear Sky, Midnight Observatory) were appended to `index.css`.
- **Why:** a heredoc append of three long themes failed with a shell quoting error, and separate files are easier to review and delete. All files are imported eagerly, so every theme's CSS ships to every user (small compared with the fonts).
- **Cost:** the first three themes are inconsistent with the rest. Moving them into `themes/` would be a harmless cleanup.

## 5. Theme choice is stored in `localStorage`

- **Decision:** `useTheme()` reads and writes `weather-theme`, and sets `data-theme` on `<html>`. No backend change, no store change.
- **Why:** it keeps the theme purely a frontend concern, so the backend API is untouched. It is per browser, not per user.

## 6. Fonts come from Google Fonts in `index.html`

- **Decision:** one `<link>` loads all fonts the themes use.
- **Why:** simplest option with no build changes.
- **Cost:** about 20 font families load on every first visit, even for themes nobody picked, and it needs internet access. Per-theme font loading would fix this.

## 7. Documentation set: `AGENTS.md` + `docs/STATUS.md` + `docs/DECISIONS.md`

- **Decision:** `AGENTS.md` holds stable rules, `STATUS.md` holds current state and next steps, `DECISIONS.md` holds the reasons. No separate changelog and no `CLAUDE.md`.
- **Why:** the project is worked on from several tools and PCs, and tool memory and chat history do not travel. These files are committed, so they do. Git history already serves as the changelog. Claude Code reads `AGENTS.md` directly when there is no `CLAUDE.md`; if one is ever added, its first line should be `@AGENTS.md`.

## 8. Adaptive Weather sets a `data-sky` attribute from a hook

- **Decision:** `useAdaptiveSky()` (called in `ThemeSelector`) sets `data-sky` on `<html>` only while the `adaptive` theme is active. It maps the selected location's condition text and the Singapore hour to one of five skies; `themes/adaptive.css` swaps CSS variables per sky. The attribute is removed when you switch theme.
- **Why:** it is the only theme whose look depends on data, but the CSS still has to stay presentation-only. A `data-` attribute keeps the data logic in one small file, and it reads from the store without writing to it, so the data, refresh and API behaviour stay as they were.
- **Detail:** night is 19:00–06:59 Singapore time unless the NEA text says "(Day)" or "(Night)", which wins. The hook re-checks every minute so the sky follows the clock.
- **Cost:** the sky is only as good as the forecast text. Anything that is not thunder, rain or fair counts as cloud.

## 9. High Contrast is a different kind of theme

- **Decision:** unlike the decorative themes it enlarges text and sets `min-height: 44px` on buttons and inputs, in addition to colours.
- **Why:** its purpose is accessibility, which is about size and focus as much as colour.
- **Cost:** it changes layout, not just paint, so it is the theme most likely to look cramped on a narrow screen. It has not been audited with a contrast checker.

## 10. A rate-limited data.gov.sg call waits out the 10-second window

- **Decision:** on HTTP 429, `fetchJson()` in `backend/src/weather.ts` waits 10.5 s and retries, up to 3 attempts in all. It used to wait 1 s, 2 s, 3 s over 4 attempts. The wait is the `rateLimitWaitMs` client option, so tests can set it to 0.
- **Why:** without an API key the v2 real-time API allows 6 calls per 10-second window and a refresh makes 10. The old waits added up to 6 s, so the 7th call (UV) could fail every retry and come back `null` ("Unavailable"). Asked for and approved by the user on 2026-12-11.
- **Cost:** a refresh now takes about 11 s instead of 1–7 s, and back-to-back refreshes longer (two in a row took 11 s and 22 s), because 10 calls need two windows. Setting `WEATHER_API_KEY` raises the limit (12 per 10 s with a Dev key) and makes refreshes faster again. Caching the island-wide sources (UV, 24-hour, 4-day, PSI/PM2.5) across locations would cut the calls further; not done.

## 11. A refresh keeps the last good 2-hour forecast when that call fails

- **Decision:** the refresh route passes the location's saved weather into `getCurrentWeather()`. If the 2-hour forecast call fails (or its response can't be used), the saved `condition`, `area`, `valid_period_text` and `observed_at` are kept. Only when a forecast has loaded before (`observed_at` set); a never-refreshed location still shows "Unavailable". Asked for and approved by the user on 2026-12-14.
- **Why:** without it, one rate-limited call wiped a location's name and condition, and the card fell back to showing coordinates until a later refresh succeeded. The name is what users recognise a location by.
- **Why only the forecast fields:** the area name comes only from that call, and `observed_at` is the forecast's own update time, so the kept values stay consistent with each other and the card's "updated" time stays honest. Readings such as temperature, UV or PSI still go to null when their call fails, so a stale reading is never shown as current.
- **Cost:** after a failed forecast call, a card can show a fresh temperature next to an older forecast; its time shows the forecast's age. Because `observed_at` stays old, the frontend still sees the location as stale and auto-refreshes it on the next load, which is what we want.

## 12. "Use my location" saves the area's centre, matches by name, and posts the position

- **Decision:** the button saves the nearest forecast area's centre point (`label_location`), not the user's position, through the unchanged `POST /api/locations`. A location counts as "already saved" when its area name equals the nearest area's name (or when adding returns 409). The position goes to a new `POST /api/areas/nearest` in the request body, not a GET query string. Designed in a `/grill-me` session and approved by the user on 2026-12-17 (spec: `.scratch/use-my-location/spec.md`).
- **Why:** the centre point stands for "Bishan", not someone's home, so no exact position is stored, and it always maps back to the same area. Matching by name means a point typed by hand in the same area is recognised. The request logger writes full URLs to the app log, so a query string would put the position on disk; a body does not. The nearest-area calculation lives once on the backend (`nearestForecastArea` in `weather.ts`), shared with the weather snapshot, so the two never disagree.
- **Cost:** a location added this way shows the area's weather at its centre, a few hundred metres from the user. The area list is cached in memory for 24 hours (kept past that if the refetch fails), so a renamed area takes up to a day to appear; a server restart clears it.

## 13. The Starlight docs site is the `docs` workspace, in the existing `docs/` folder

- **Decision:** the documentation site is Astro Starlight (Astro 7, Starlight 0.43), set up by hand as a third npm workspace, `docs`, in the existing `docs/` folder, then given the starter pages of the official `create astro --template starlight` template (the "Welcome to Starlight" splash page with the Houston image, an example guide and an example reference page, the template's sidebar and favicon) so the site shows a working example until the real pages are written. (Replaced on 2026-12-19 by pages written from the code: guides, architecture with Mermaid diagrams, and reference, in `docs/src/content/docs/{guides,architecture,reference}/`, with an autogenerated sidebar group per folder.) The template's GitHub link points at this repo and the title is "Weather Starter Docs". Pages go in `docs/src/content/docs/`; `npm run docs` runs `astro dev` on http://localhost:4321. `docs/package.json` also depends on `cookie@^2`, which the docs code never imports, and on `sharp`, which Astro uses to optimise the hero image.
- **Why:** the first commit's `.gitignore` already ignored `docs/.astro/` and `docs/dist/`, so the course expects the site there. Starlight reads only `src/content/docs/`, so STATUS, DECISIONS, `agents/` and `reference/` can stay where every tool and `AGENTS.md` expect them and are not published. The `cookie` dependency fixes `astro build`: the build writes Astro's server code to `docs/dist/.prerender/` and imports it from there, so its `import 'cookie'` resolves from `docs/`. Without a copy in `docs/node_modules/` it reached Express's `cookie@0.7.2` hoisted at the repo root and failed with "Named export 'parseCookie' not found" (`npm run docs` worked anyway, because the dev server loads Astro from `node_modules/astro/`, next to its own `cookie@2`).
- **Cost:** the site has no `site` URL yet, so the sitemap is skipped (a build warning). Astro 7 needs Node 22.23.4 or later. Keep `cookie` at the major Astro uses when Astro is upgraded, and remove it once the root no longer has an older `cookie` (Express 5 uses `cookie@1`, which still lacks `parseCookie`). `npm audit` gained moderate findings from `astro` → `svgo` → `css-what` (build-time only, no non-breaking fix).
- **Mermaid (added 2026-12-19):** ` ```mermaid ` fenced blocks become diagrams through `astro-mermaid` 2.2.2, listed before `starlight()` in `docs/astro.config.mjs` (its own docs require that order, so its plugin sees the blocks before Starlight's code highlighting). `mermaid` is pinned to `^12` because astro-mermaid 2.2.2 accepts mermaid 10–12 and npm's latest is 13.0.0; move to 13 only when astro-mermaid allows it. Diagrams are drawn in the browser, and the theme follows Starlight's light/dark switch (`autoTheme`, the default). Every page gets an 8 KB loader script; the Mermaid bundle (over 500 kB, hence a Vite chunk-size warning in `astro build`) is loaded only on pages that have a diagram. Without JavaScript a diagram shows as its source text.

# Status

Last updated: 2026-12-03. Keep this short. Update it at the end of each work session.

## Where things are

- Git branch: `fix/stale-weather` (same commit as `main`, `b2100d9`; never pushed).
- **Nothing below is committed yet.** All of it is uncommitted in the working tree. Commit before switching machines or tools.

## Done

- **Theme system** (uncommitted): a Theme dropdown fixed top right, persisted in `localStorage`. 14 themes, in selector order:
  apple (the original look, the default), clear-sky, midnight-observatory, glassmorphism, retro-terminal, paper-almanac, swiss-minimal, neo-brutalist, pastel-soft, aurora, storm-front, solarized-warm, tropical-sunset, nordic-frost.
  - These are entries 1–13 of an earlier 18-idea list, plus `apple`.
  - Files: `frontend/src/theme.ts`, `components/ThemeSelector.tsx`, `themes/*.css` (one per theme except apple/clear-sky/midnight-observatory), `main.tsx` imports, extra fonts in `frontend/index.html`.
  - Apple, Clear Sky and Midnight Observatory CSS lives at the bottom of `frontend/src/index.css`; the rest are in `themes/`.
- Existing data, map, add-location flow, refresh behaviour and backend API were left unchanged by the theme work.

## Not themed yet

Remaining ideas from the original list: Cyberpunk Neon, Newspaper Forecast, Cockpit HUD, High Contrast Accessible, Adaptive Weather (changes with live conditions, the most work).

## Known gaps / unverified

- Each theme was only checked visually at the top of the page (and a few at the tiles/map). **Not checked in any non-Apple theme:** the add-location form, the fullscreen map, error and empty states.
- Narrow window: the "33°" in the 4-day forecast looked clipped in the preview at a small width; not investigated (may affect all themes).
- In Retro Terminal and Paper Almanac the Theme selector can overlap the "Home" label on the hero at narrow widths.
- Themes rely on attribute selectors over Tailwind class names (see `docs/DECISIONS.md`), so they are fragile to component class changes.
- Google Fonts: all theme fonts load up front (about 15 families). Could load per theme.
- No ESLint/Prettier config or scripts, empty Husky pre-commit hook. Tests were not run as part of the theme work.

## Other uncommitted changes (not from the theme work)

`git status` also shows changes this theme work did not make: backend (`db.ts`, `weather.ts`, `routes/locations.ts` and its test, new `weather.test.ts`), frontend (`api.ts`, `store.tsx`, `types.ts`, `format.ts`, new `weatherAge.ts` and test, map components, `WeatherIcon.tsx`, `Hero.tsx`, `HourlyStrip.tsx`, `Tiles.tsx`, etc.) and `vitest.config.ts`. The branch name suggests stale-weather refresh work, but check `git diff` before committing. Commit the theme work separately from these.

## Next

1. Review and commit the existing work in separate commits (stale-weather work vs. themes).
2. Check the add-location form and fullscreen map in each theme.
3. Decide whether to build the remaining theme ideas.
4. Add ESLint/Prettier config and wire up the pre-commit hook, if wanted.

## Recent changes

- 2026-12-03: added `AGENTS.md`, `docs/STATUS.md`, `docs/DECISIONS.md`.
- 2026-11/12: theme selector and 14 themes (uncommitted).

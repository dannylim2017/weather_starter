# AGENTS.md

Singapore weather app: Express + SQLite (Drizzle) backend, React 18 + Vite + Tailwind frontend, one npm workspace (`backend`, `frontend`). Weather comes from data.gov.sg (no API key). See `README.md` for architecture, API and data flow.

**Before you start:** read `docs/STATUS.md` (current state, known gaps) and `docs/DECISIONS.md` (why things are the way they are). **Before you finish:** update `docs/STATUS.md`.

## Commands

```bash
npm install
npm run dev          # Express + Vite via Portless -> http://weather-starter.localhost:1355
npm test             # Vitest, run once (backend/src and frontend/src *.test.ts)
npm run build        # build frontend, compile backend
npm run format       # Prettier, whole repo (config: .prettierrc.json)
npm run lint         # ESLint, whole repo (config: eslint.config.js)
npm run doctor       # check /health and /api/locations on a running server
npm run reset        # delete the local SQLite db (backend/weather.db)
npm run db:generate  # after editing backend/src/schema.ts
npm run db:migrate
npx tsc --noEmit -p frontend   # type-check the frontend (no npm script for this)
```

Tests run serially in forked processes (see `vitest.config.ts`); don't enable file parallelism, the tests share a SQLite file.

## Layout

- `backend/src/` — `server.ts` (Express + Vite middleware), `db.ts`, `schema.ts`, `weather.ts` (data.gov.sg client), `routes/locations.ts`
- `frontend/src/` — `state/store.tsx` (all app state), `api.ts`, `components/`, `index.css`, `theme.ts`, `themes/*.css`
- `backend/drizzle/` — generated migrations; never hand-edit
- `scripts/*.mjs` — dev/start/doctor/reset helpers

## Conventions

- TypeScript everywhere, ES modules. Tailwind utility classes in components; no CSS modules.
- Windows is a supported dev platform: no POSIX-only env var syntax in npm scripts, and `spawn` needs `shell: true`.
- Prettier formats everything from one root config, `.prettierrc.json` (the course settings: 100 columns, 2-space indent, single quotes, semicolons, `es5` trailing commas; plus `endOfLine: auto`); run `npm run format` before committing. ESLint lints everything from one root flat config, `eslint.config.js` (JS + typescript-eslint recommended everywhere, React and React Hooks rules for `frontend/src`, `eslint-config-prettier` last); `npm run lint` should be clean. `.husky/pre-commit` is empty, so nothing enforces either automatically.
- Commit messages use a conventional prefix (`fix:`, `chore:`, `feat:`).

## Themes (easy to break)

A theme is a `data-theme` value on `<html>`, set by `useTheme()` in `frontend/src/theme.ts` and saved in `localStorage` (`weather-theme`). The default and original look is `apple`. The selector is `components/ThemeSelector.tsx`, fixed top right.

Themes do **not** change components. Each `themes/<id>.css` restyles the existing Tailwind classes with attribute selectors such as `[data-theme='x'] [class*='bg-white/[']` and `[class*='text-white']`. So:

- Renaming or changing the `text-white*`, `bg-white/*`, `border-white/*`, `bg-black/*` or `uppercase` classes in a component can silently break every theme. Check all themes after such a change. The light themes also restyle the error classes (`bg-red-500/*`, `text-red-100*`) and the fullscreen map close button (`bg-slate-800/*`).
- To add a theme: create `frontend/src/themes/<id>.css` (scope everything under `[data-theme='<id>']`), import it in `main.tsx`, add `{ id, label }` to `THEMES` in `theme.ts`, and add any new fonts to the Google Fonts link in `frontend/index.html`.
- The page background is the `--app-background` CSS variable; the map tile colours are changed with a CSS `filter` on `.leaflet-tile-pane`.

## Boundaries

- **Never:** commit `.env*` (except `.env.example`), `backend/*.db*` or `backend/logs/`; hand-edit `backend/drizzle/`; change the API shape (`/api/locations*`) without being asked.
- **Ask first:** adding dependencies; changing the add-location flow, refresh behaviour or map behaviour; deleting or force-pushing branches.
- **Remotes:** `origin` is a personal fork (`dannylim2017/weather_starter`), `upstream` is `AISG-AIAP/weather_starter`. Pull from `upstream` only, never push to it. Push to `origin`. The upstream push URL is disabled locally; this is per-clone git config, so on a new machine run `git remote set-url --push upstream DISABLED`.

## Definition of done

`npm test` passes, `npx tsc --noEmit -p frontend` is clean, UI changes are checked in a browser (for theme work, in at least the Apple theme and the theme you touched), and `docs/STATUS.md` is updated.

---
title: Development
description: Project layout, tests, linting, database migrations and the production build.
sidebar:
  order: 3
---

## Project layout

```text
weather-starter/
├── backend/
│   ├── drizzle/              # Generated SQL migrations (never edit by hand)
│   └── src/
│       ├── server.ts         # Express app: routes, logging, Vite middleware or static files
│       ├── routes/
│       │   ├── locations.ts  # /api/locations endpoints
│       │   └── areas.ts      # /api/areas, /api/areas/nearest and the forecast area cache
│       ├── db.ts             # SQLite connection, migrations and data access
│       ├── schema.ts         # Drizzle table definition and the WeatherSnapshot type
│       ├── weather.ts        # data.gov.sg client
│       └── logger.ts         # pino logger (stdout and backend/logs/app.log)
├── frontend/
│   ├── index.html
│   └── src/
│       ├── main.tsx          # Entry point: renders <App />, imports the theme CSS
│       ├── App.tsx
│       ├── api.ts            # fetch wrapper for /api
│       ├── state/store.tsx   # All app state (React context)
│       ├── myLocation.ts     # "Use my location" flow
│       ├── areaPicker.ts     # Area picker search and "Saved" matching
│       ├── weatherAge.ts     # When a saved reading counts as stale
│       ├── theme.ts          # Theme list and useTheme()
│       ├── adaptiveSky.ts    # Sky for the Adaptive Weather theme
│       ├── components/       # Sidebar, Hero, tiles, map, forecast strips
│       └── themes/*.css      # One file per theme
├── docs/                     # This Astro Starlight site (the `docs` workspace)
├── scripts/*.mjs             # dev, start, doctor, reset, link-skills
└── drizzle.config.ts
```

`docs/STATUS.md` and `docs/DECISIONS.md` sit in the `docs/` folder but aren't part of this site. They record the project's current state and the reasons behind its design.

## Tests

```bash
npm test          # run once
npm run test:watch
```

Tests use Vitest and live next to the code as `*.test.ts` under `backend/src` and `frontend/src`:

| File                                   | Covers                                                                                |
| -------------------------------------- | ------------------------------------------------------------------------------------- |
| `backend/src/api.test.ts`              | The HTTP API through supertest, with a fake weather client                            |
| `backend/src/routes/locations.test.ts` | The locations router                                                                  |
| `backend/src/weather.test.ts`          | The data.gov.sg client: parsing, nearest station, area and region, retries, fallbacks |
| `frontend/src/myLocation.test.ts`      | Every "Use my location" outcome                                                       |
| `frontend/src/areaPicker.test.ts`      | Area search, saved-area matching and what choosing an area does                       |
| `frontend/src/adaptiveSky.test.ts`     | The Adaptive Weather sky for each condition, day and night                            |
| `frontend/src/weatherAge.test.ts`      | When a reading is stale                                                               |

The tests share one SQLite file, so `vitest.config.ts` runs them one file at a time in forked processes. Don't turn on file parallelism. React components have no automated tests; there is no DOM testing library in the project.

The backend is easy to test because `createApp()` in `server.ts` takes options: a fake `weatherClient`, a fake clock (`now`) for the area cache, and switches for the Vite middleware and request logging.

## Lint, format and type-check

```bash
npm run lint                   # ESLint, one flat config for the repo (eslint.config.js)
npm run format                 # Prettier, one config for the repo (.prettierrc.json)
npx tsc --noEmit -p frontend   # type-check the frontend
npx tsc --noEmit -p docs       # type-check the docs site config
```

A Husky pre-commit hook runs `eslint .` and `vitest run` and blocks the commit if either fails. Prettier isn't checked by the hook, so run `npm run format` before committing.

## Changing the database

1. Edit the table in `backend/src/schema.ts`. If you add weather fields, also update `WeatherSnapshot` there and in `weather.ts`, and `weatherToColumns` and `rowToRecord` in `db.ts`.
2. Run `npm run db:generate` to write a new migration to `backend/drizzle/`.
3. Restart the server. `db.ts` applies pending migrations on startup. (`npm run db:migrate` applies them without starting the server.)

`npm run reset` deletes `backend/weather.db` and its `-shm` and `-wal` files, so the next start begins with an empty database.

## Production build

```bash
npm run build
npm run start
```

`npm run build` type-checks and builds the frontend into `frontend/dist`, and compiles the backend into `backend/dist`. `npm run start` runs `backend/dist/server.js` with `NODE_ENV=production`: Express then serves `frontend/dist` as static files, with `index.html` for any other path, instead of running Vite. It listens on `127.0.0.1` at `PORT` (default 3000), without Portless.

## Conventions

- TypeScript and ES modules everywhere. Tailwind utility classes in components, no CSS modules.
- Keep npm scripts cross-platform: no POSIX-only environment variable syntax, and `spawn` with `shell: true` on Windows.
- Themes restyle the components' Tailwind classes from outside. Renaming classes such as `text-white/70` or `bg-white/[0.08]` can break themes; see [Frontend](/architecture/frontend/#themes).
- Commit messages start with a conventional prefix: `feat:`, `fix:`, `chore:`, `docs:`.

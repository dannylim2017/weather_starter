---
title: Configuration
description: Environment variables and the optional data.gov.sg API key.
sidebar:
  order: 3
---

The app runs without any configuration. To change something, copy `.env.example` to `.env` in the repo root. The backend loads `.env` on start (through `dotenv`). `.env` is gitignored: never commit it.

## Environment variables

| Variable              | Default                    | Used by                               | Effect                                                                                                                |
| --------------------- | -------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `WEATHER_API_KEY`     | none                       | `weather.ts`                          | data.gov.sg API key, sent as `x-api-key`. Raises the limit from 6 to 12 calls per 10 seconds.                         |
| `DATABASE_PATH`       | `backend/weather.db`       | `db.ts`, `npm run reset`, drizzle-kit | Where the SQLite database lives                                                                                       |
| `LOG_FILE_PATH`       | `backend/logs/app.log`     | `logger.ts`                           | The log file (logs also go to stdout)                                                                                 |
| `LOG_LEVEL`           | `info` (`silent` in tests) | `logger.ts`                           | pino log level                                                                                                        |
| `PORT`                | `3000`                     | `server.ts`                           | Port the server listens on, on `127.0.0.1`. Portless sets it in development.                                          |
| `NODE_ENV`            | none                       | `server.ts`, `logger.ts`              | `production` serves `frontend/dist` instead of Vite. `test` turns off the frontend, request logging and the log file. |
| `PORTLESS_PORT`       | `1355`                     | `scripts/dev.mjs`                     | Port of the Portless proxy                                                                                            |
| `PORTLESS_HTTPS`      | `0`                        | `scripts/dev.mjs`                     | `1` makes Portless serve the dev URL over HTTPS                                                                       |
| `WEATHER_STARTER_URL` | `http://127.0.0.1:3000`    | `npm run doctor`                      | Which server the health check calls                                                                                   |

Relative paths are resolved from the directory you run the command in, normally the repo root.

## data.gov.sg API key

No key is needed. Without one, data.gov.sg allows 6 calls per 10 seconds, and the app retries rate-limited calls, so a refresh takes about 11 seconds.

To use a key, get a Dev API key from data.gov.sg, then set it in `.env`:

```bash
WEATHER_API_KEY=your_api_key_here
```

Restart the server after changing `.env`. A wrong key makes data.gov.sg answer 401 or 403, which the app reports as _Weather provider rejected request (check API key)_.

## Test settings

`vitest.config.ts` sets `NODE_ENV=test` and `LOG_LEVEL=silent`, and runs test files one at a time in forked processes, because the tests share one SQLite file.

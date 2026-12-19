---
title: Getting started
description: Install the project and run the app and the docs site locally.
sidebar:
  order: 1
---

Weather Starter is one npm workspace with three packages: `backend` (Express and SQLite), `frontend` (React, Vite and Tailwind) and `docs` (this site). In development the backend and the frontend run in a single Node process.

## Prerequisites

- **Node.js 22.23.4 or later.** The backend uses Node's built-in `node:sqlite` module, and the docs site uses Astro 7, which needs this version.
- **Git.** Windows, macOS and Linux all work. Windows is a supported development platform.
- **No API key.** data.gov.sg works without one. A key only raises the rate limit; see [Configuration](/reference/configuration/).

## Install and run

```bash
npm install
npm run dev
```

`npm run dev` starts the server through [Portless](https://www.npmjs.com/package/portless), which gives it a stable local name. Open:

```text
http://weather-starter.localhost:1355
```

The first start creates the SQLite database at `backend/weather.db` and applies the migrations in `backend/drizzle/`. A new database is empty: add a location from the sidebar to see weather. See [Using the app](/guides/using-the-app/).

:::note
Without an API key, data.gov.sg allows only 6 calls per 10 seconds, and one weather refresh makes 10 calls to it (plus one to its older v1 host). When the limit is hit, the app waits out the window and tries again, so a refresh can take about 11 seconds. See [Weather data](/architecture/weather-data/#rate-limits-and-retries).
:::

## Check that it is running

With the server running, in another terminal:

```bash
npm run doctor
```

It calls `/health` and `/api/locations` and prints `Weather Starter is healthy at …`. By default it checks `http://127.0.0.1:3000`; set `WEATHER_STARTER_URL` to check another address, for example the Portless one.

## Run the docs site

```bash
npm run docs
```

This site is then at `http://localhost:4321`. Pages are Markdown or MDX files in `docs/src/content/docs/`. A fenced code block marked `mermaid` is drawn as a diagram.

## Commands

| Command                 | What it does                                                   |
| ----------------------- | -------------------------------------------------------------- |
| `npm run dev`           | Start Express and Vite through Portless, with file watching    |
| `npm run docs`          | Start this docs site                                           |
| `npm test`              | Run the Vitest tests once                                      |
| `npm run lint`          | Run ESLint over the whole repo                                 |
| `npm run format`        | Format the whole repo with Prettier                            |
| `npm run build`         | Build the frontend to `frontend/dist` and compile the backend  |
| `npm run start`         | Run the compiled server in production mode on `127.0.0.1:3000` |
| `npm run doctor`        | Check `/health` and `/api/locations` on a running server       |
| `npm run reset`         | Delete the local SQLite database                               |
| `npm run db:generate`   | Generate a migration after editing `backend/src/schema.ts`     |
| `npm run db:migrate`    | Apply migrations to the database with drizzle-kit              |
| `npm run build -w docs` | Build this docs site to `docs/dist/`                           |

Next: [Using the app](/guides/using-the-app/), or [Development](/guides/development/) to work on the code.

---
title: Backend
description: The Express server, its routes, error handling, the SQLite store and logging.
sidebar:
  order: 2
---

The backend lives in `backend/src`. `server.ts` exports `createApp()`, which builds the Express app. When the file is run directly, it listens on `127.0.0.1` at `PORT` (default 3000).

## Request pipeline

```mermaid
flowchart TB
  Req["Incoming request"] --> Log["pino-http<br/>request logging"]
  Log --> Json["express.json()<br/>body parsing"]
  Json --> Health{"/health?"}
  Health -->|yes| H["{ status: 'healthy' }"]
  Health -->|no| Logs{"POST /api/logs?"}
  Logs -->|yes| L["Frontend event<br/>written to the log"]
  Logs -->|no| Loc["Locations router<br/>/api/locations..."]
  Loc --> Areas["Areas router<br/>/api/areas..."]
  Areas --> Front{"Development?"}
  Front -->|yes| Vite["Vite middleware<br/>serves the React app"]
  Front -->|"no, production"| Static["frontend/dist<br/>and index.html fallback"]
  Vite --> Err["Error handler<br/>500 Internal server error"]
  Static --> Err
```

`createApp()` takes options, mainly for tests:

| Option                 | Default                        | Used for                              |
| ---------------------- | ------------------------------ | ------------------------------------- |
| `weatherClient`        | a new `SingaporeWeatherClient` | Tests pass a fake client              |
| `now`                  | `Date.now`                     | The clock for the forecast area cache |
| `serveFrontend`        | on unless `NODE_ENV` is `test` | Vite middleware or the static build   |
| `enableRequestLogging` | on unless `NODE_ENV` is `test` | pino-http request logs                |

## Routes

| File                  | Endpoints                                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------------------------- |
| `server.ts`           | `GET /health`, `POST /api/logs`                                                                           |
| `routes/locations.ts` | `GET` and `POST /api/locations`, `GET` and `DELETE /api/locations/:id`, `POST /api/locations/:id/refresh` |
| `routes/areas.ts`     | `GET /api/areas`, `POST /api/areas/nearest`                                                               |

The full contract is in the [HTTP API reference](/reference/api/).

### Creating a location

```mermaid
sequenceDiagram
  participant B as Browser
  participant R as locations.ts
  participant D as db.ts
  participant W as weather.ts

  B->>R: POST /api/locations
  alt bad or outside Singapore
    R-->>B: 422
  end
  R->>D: createLocation()
  alt already saved
    D-->>R: DuplicateLocationError
    R-->>B: 409
  end
  D-->>R: row, "Not refreshed"
  R->>W: getCurrentWeather()
  Note over W: 11 calls to data.gov.sg
  alt some data loaded
    W-->>R: snapshot
    R->>D: updateWeather()
    R-->>B: 201 with weather
  else every call failed
    W-->>R: WeatherProviderError
    R-->>B: 201 with weather_error
  end
```

The location is saved before the weather is fetched, so a data.gov.sg outage never loses the location. The response is still `201`, with a `weather_error` field saying why the weather is missing.

### Refreshing a location

`POST /api/locations/:id/refresh` loads the row and calls `getCurrentWeather(lat, lon, previous)` with the saved weather as `previous`. The new snapshot replaces the old one. When every data source fails, the old snapshot is left untouched and the endpoint answers `502` with the provider's message. See [Weather data](/architecture/weather-data/) for how partial failures are handled.

### The forecast area cache

`GET /api/areas` (the area picker) and `POST /api/areas/nearest` ("Use my location") both need the list of 2-hour forecast areas and their centre points. `routes/areas.ts` keeps one shared list in memory:

```mermaid
stateDiagram-v2
  [*] --> Empty
  Empty --> Loading: first request
  Loading --> Fresh: list loaded
  Loading --> Empty: failed, caller gets 502
  Fresh --> Fresh: request within 24 hours
  Fresh --> Refetching: request after 24 hours
  Refetching --> Fresh: new list loaded
  Refetching --> Fresh: refetch failed, old list kept
```

- **24-hour lifetime.** Area names and centres rarely change.
- **One fetch at a time.** Requests that arrive during a fetch wait for it rather than starting their own, which saves rate limit.
- **Stale on error.** If a refetch fails, the old list keeps being used. An error only reaches the caller if no list has ever loaded.
- **Per process.** A server restart empties the cache.
- **Usually free.** The weather client keeps the area metadata of every 2-hour forecast it downloads, and every refresh downloads one, so `getForecastAreas()` reuses that list for up to 24 hours instead of making its own call. Before this, opening the picker while stale locations were refreshing could wait 21 seconds and fail with HTTP 429.
- **Rate limit message.** If the list still fails because of the rate limit, both routes answer `502` with _data.gov.sg is busy right now. Try again in a few seconds._ instead of the raw HTTP 429 text.

`/api/areas/nearest` is a `POST`, not a `GET` with a query string, because the request logger writes full URLs to `backend/logs/app.log`, and the user's position must not end up there.

## Errors

| Situation                                       | Status | Body                                      |
| ----------------------------------------------- | ------ | ----------------------------------------- |
| Missing or invalid input                        | 422    | `{ "detail": "…" }`                       |
| Location not found                              | 404    | `{ "detail": "Location not found" }`      |
| Same coordinates already saved                  | 409    | `{ "detail": "Location already exists" }` |
| data.gov.sg unavailable (refresh, nearest area) | 502    | `{ "detail": "<provider message>" }`      |
| Anything else                                   | 500    | `{ "detail": "Internal server error" }`   |

Problems with data.gov.sg are raised as `WeatherProviderError` (in `weather.ts`). The routes turn that into `502`. Every other error goes to the final error handler, which logs it and answers `500`.

## Database

`db.ts` opens `backend/weather.db` (or `DATABASE_PATH`) with Node's built-in `node:sqlite` `DatabaseSync`, turns on WAL journaling, and wraps the connection in Drizzle's `sqlite-proxy` driver. On startup it applies any pending migrations from `backend/drizzle/`.

There is one table, `locations`: the coordinates plus one column per snapshot field. The forecast lists are stored as JSON text. A unique index on `(latitude, longitude)` stops the same point being saved twice. The columns are listed in [Data model](/reference/data-model/).

| Function                      | Does                                                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `listLocations()`             | All rows, newest first (`created_at`, then `id`, descending)                                                       |
| `createLocation(lat, lon)`    | Insert with a placeholder snapshot (`condition: "Not refreshed"`); throws `DuplicateLocationError` for a duplicate |
| `getLocation(id)`             | One row or `null`                                                                                                  |
| `updateWeather(id, snapshot)` | Overwrite the snapshot columns                                                                                     |
| `deleteLocation(id)`          | Delete; returns whether a row existed                                                                              |

Rows are mapped to API objects (`LocationRecord`) with the snapshot nested under `weather` and snake_case field names.

## Logging

`logger.ts` creates a pino logger that writes JSON lines to stdout and to `backend/logs/app.log` (or `LOG_FILE_PATH`). The level is `LOG_LEVEL`, default `info`; tests are silent.

- **Requests:** pino-http logs every request.
- **Frontend events:** the frontend reports user actions to `POST /api/logs` (for example `location_created` or `location_refresh_failed`). The server checks the event name and writes it to the log with `source: "frontend"`. "Use my location" events carry the outcome and the area name, never coordinates.
- **Warnings:** a failed weather fetch after create, a duplicate location, and an area-list refetch that fell back to the cached list.

---
title: HTTP API
description: Every endpoint of the Weather Starter backend, with requests, responses and errors.
sidebar:
  order: 1
---

All endpoints are on the app's own origin: `http://weather-starter.localhost:1355` in development, `http://127.0.0.1:3000` in production. Request and response bodies are JSON. Errors have the shape `{ "detail": "message" }`.

| Method   | Path                         | Purpose                                   |
| -------- | ---------------------------- | ----------------------------------------- |
| `GET`    | `/health`                    | Health check                              |
| `GET`    | `/api/locations`             | List saved locations                      |
| `POST`   | `/api/locations`             | Save a location and fetch its weather     |
| `GET`    | `/api/locations/:id`         | Get one location                          |
| `DELETE` | `/api/locations/:id`         | Delete a location                         |
| `POST`   | `/api/locations/:id/refresh` | Fetch fresh weather for a location        |
| `GET`    | `/api/areas`                 | List the 2-hour forecast areas            |
| `POST`   | `/api/areas/nearest`         | Nearest forecast area to a position       |
| `POST`   | `/api/logs`                  | Record a frontend event in the server log |

## The location object

Every location endpoint returns this shape. The `weather` fields are described in [Data model](/reference/data-model/#weather-snapshot).

```json
{
  "id": 1,
  "latitude": 1.35,
  "longitude": 103.85,
  "created_at": "2026-12-19T08:00:00",
  "weather": {
    "condition": "Partly Cloudy (Day)",
    "observed_at": "2026-12-19T15:36:44+08:00",
    "source": "api-open.data.gov.sg",
    "area": "Bishan",
    "valid_period_text": "3.00 pm to 5.00 pm",
    "temperature_c": 30.4,
    "humidity_percent": 68,
    "rainfall_mm": 0,
    "wind_speed_knots": 7.2,
    "wind_direction_degrees": 40,
    "forecast_low_c": 25,
    "forecast_high_c": 33,
    "uv_index": 5,
    "psi_twenty_four_hourly": 42,
    "pm25_one_hourly": 12,
    "air_quality_region": "central",
    "forecast_periods": [{ "label": "6 pm 19 Dec to 6 am 20 Dec", "forecast": "Partly Cloudy" }],
    "daily_forecast": [
      {
        "date": "2026-12-20",
        "forecast": "Afternoon thundery showers",
        "temperature_low_c": 24,
        "temperature_high_c": 32
      }
    ]
  }
}
```

The values above are an illustration, not real readings. `created_at` is UTC to the second, without a time zone suffix.

## `GET /health`

```json
{ "status": "healthy" }
```

## `GET /api/locations`

Returns every saved location, newest first. Reads only the database; it never calls data.gov.sg.

```jsonc
{
  "locations": [
    /* location objects */
  ],
}
```

## `POST /api/locations`

Saves a point and fetches its weather straight away.

```bash
curl -s -X POST http://weather-starter.localhost:1355/api/locations \
  -H "Content-Type: application/json" \
  -d '{"latitude": 1.35, "longitude": 103.85}'
```

| Status | When                                                                                                                                                       |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `201`  | Saved. The body is the location with its weather.                                                                                                          |
| `201`  | Saved, but every weather source failed. The body has the placeholder weather (`"condition": "Not refreshed"`) and a `weather_error` field with the reason. |
| `422`  | `latitude` or `longitude` isn't a number: `latitude and longitude are required`.                                                                           |
| `422`  | Outside latitude 1.1–1.5 or longitude 103.6–104.1: `Coordinates must be within Singapore (lat 1.1-1.5, lon 103.6-104.1)`.                                  |
| `409`  | A location with exactly these coordinates exists: `Location already exists`.                                                                               |

:::note
Values go through `Number()`, so a numeric string such as `"1.35"` is accepted, and `null` or `""` becomes `0`. That fails the Singapore check, so it gets the "within Singapore" `422` rather than "required".
:::

## `GET /api/locations/:id`

Returns one location, or `404` with `Location not found`.

## `DELETE /api/locations/:id`

`204` with no body when the location was deleted. `404` with `Location not found` when there's no such location.

## `POST /api/locations/:id/refresh`

Fetches fresh weather from data.gov.sg, saves it and returns the updated location.

```bash
curl -s -X POST http://weather-starter.localhost:1355/api/locations/1/refresh
```

| Status | When                                                                                                                                                                                                       |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `200`  | Refreshed. Sources that failed leave their fields empty; see [Partial failures](/architecture/weather-data/#partial-failures).                                                                             |
| `404`  | No such location.                                                                                                                                                                                          |
| `502`  | Every data.gov.sg call failed. The saved weather is unchanged. The `detail` is the provider's message, for example `Weather provider rate limit reached (HTTP 429)` or `Unable to reach weather provider`. |

Without an API key a refresh can take about 11 seconds because of rate-limit retries.

## `GET /api/areas`

Every 2-hour forecast area with its centre point, as the area picker shows them. Served from the shared 24-hour area cache, so it usually costs no call to data.gov.sg.

```json
[
  { "name": "Ang Mo Kio", "latitude": 1.375, "longitude": 103.839 },
  { "name": "Bishan", "latitude": 1.350772, "longitude": 103.839 }
]
```

| Status | When                                                                                                                              |
| ------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `200`  | The list, in data.gov.sg's order (the picker sorts it).                                                                           |
| `502`  | The list has never loaded and data.gov.sg failed. A rate limit gives `data.gov.sg is busy right now. Try again in a few seconds.` |

## `POST /api/areas/nearest`

Maps a position to the nearest 2-hour forecast area. Saves nothing. Used by "Use my location". It shares the area list with `GET /api/areas`.

```jsonc
// request
{ "latitude": 1.3521, "longitude": 103.8485 }
// response 200
{ "name": "Bishan", "latitude": 1.350772, "longitude": 103.839 }
```

| Status | When                                                                                       |
| ------ | ------------------------------------------------------------------------------------------ |
| `200`  | The nearest area's name and centre point.                                                  |
| `422`  | A coordinate is missing, empty or not a number: `latitude and longitude are required`.     |
| `422`  | Outside latitude 1.1–1.5 or longitude 103.6–104.1: `You appear to be outside Singapore`.   |
| `502`  | The area list has never loaded and data.gov.sg failed (same messages as `GET /api/areas`). |

Unlike `POST /api/locations`, `null` and `""` count as missing here. The area list is cached for 24 hours; see [The forecast area cache](/architecture/backend/#the-forecast-area-cache). The endpoint is a `POST` so the position stays out of the request log, which records URLs.

## `POST /api/logs`

Records a frontend interaction in the server log. The frontend sends these fire-and-forget.

```json
{ "event": "location_created", "metadata": { "locationId": 3 }, "page": "/" }
```

- `event` must match `^[a-z][a-z0-9_.:-]{1,63}$`, or the answer is `422` with `event is required`.
- `metadata` is logged only if it's an object, and `page` only if it's a string.
- On success the answer is `204`.

Events the frontend sends:

| Event                                                                     | When                                                                   |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `location_form_opened`                                                    | **Add Location** opened                                                |
| `location_create_submitted`, `location_created`, `location_create_failed` | Adding an area from the picker (with `source: 'picker'` and `area`)    |
| `location_picker_existing`                                                | An area already in the list was chosen (`area`, `locationId`, `match`) |
| `location_locate_clicked`, `location_locate_finished`                     | "Use my location" (outcome and area name only)                         |
| `location_refresh_clicked`, `location_auto_refresh_started`               | A manual or page-load refresh starts                                   |
| `location_refreshed`, `location_refresh_failed`                           | A refresh ends                                                         |
| `location_delete_clicked`, `location_deleted`, `location_delete_failed`   | Deleting                                                               |

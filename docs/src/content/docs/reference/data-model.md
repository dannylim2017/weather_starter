---
title: Data model
description: The locations table and the weather snapshot fields.
sidebar:
  order: 2
---

Everything is stored in one SQLite table, `locations`, defined with Drizzle in `backend/src/schema.ts`. Migrations are generated into `backend/drizzle/` and applied when the server starts.

## The `locations` table

```mermaid
erDiagram
  LOCATIONS {
    integer id PK "autoincrement"
    real latitude "not null, unique with longitude"
    real longitude "not null, unique with latitude"
    text created_at "not null, UTC, to the second"
    text condition
    text observed_at
    text source
    text area
    text valid_period_text
    real temperature_c
    real humidity_percent
    real rainfall_mm
    real wind_speed_knots
    real wind_direction_degrees
    real forecast_low_c
    real forecast_high_c
    real uv_index
    real psi_twenty_four_hourly
    real pm25_one_hourly
    text air_quality_region
    text forecast_periods "JSON list, not null"
    text daily_forecast "JSON list, not null"
  }
```

- **One row per location.** The latest weather snapshot is stored in the same row. History isn't kept: each refresh overwrites the snapshot.
- **Unique coordinates.** The `locations_latitude_longitude_unique` index stops the same point being saved twice; the API answers `409`.
- **JSON columns.** `forecast_periods` and `daily_forecast` are JSON text. Drizzle converts them to and from arrays.

## Weather snapshot

The API returns the snapshot columns as a nested `weather` object, with the same snake_case names. All fields can be `null` (or an empty list) when data.gov.sg didn't provide them.

| Field                    | Type          | Meaning                                                                                                                                         |
| ------------------------ | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `condition`              | text          | 2-hour forecast for the nearest area, e.g. `Partly Cloudy (Day)`. `Not refreshed` before the first fetch, `Unavailable` if it has never loaded. |
| `observed_at`            | ISO time      | When NEA updated that 2-hour forecast. Used to decide when a reading is stale.                                                                  |
| `source`                 | text          | `api-open.data.gov.sg`, or `not-refreshed` before the first fetch                                                                               |
| `area`                   | text          | Nearest 2-hour forecast area, e.g. `Bishan`                                                                                                     |
| `valid_period_text`      | text          | The forecast's validity, e.g. `1.00 pm to 3.00 pm`                                                                                              |
| `temperature_c`          | number, °C    | Nearest station                                                                                                                                 |
| `humidity_percent`       | number, %     | Nearest station                                                                                                                                 |
| `rainfall_mm`            | number, mm    | Nearest rain gauge, last 5 minutes                                                                                                              |
| `wind_speed_knots`       | number, knots | Nearest station (the UI shows km/h)                                                                                                             |
| `wind_direction_degrees` | number, °     | Nearest station                                                                                                                                 |
| `forecast_low_c`         | number, °C    | Today's low from the 24-hour forecast                                                                                                           |
| `forecast_high_c`        | number, °C    | Today's high from the 24-hour forecast                                                                                                          |
| `uv_index`               | number        | Latest island-wide UV index                                                                                                                     |
| `psi_twenty_four_hourly` | number        | 24-hour PSI for `air_quality_region`                                                                                                            |
| `pm25_one_hourly`        | number, µg/m³ | 1-hour PM2.5 for `air_quality_region`                                                                                                           |
| `air_quality_region`     | text          | `north`, `south`, `east`, `west` or `central`                                                                                                   |
| `forecast_periods`       | list          | `{ label, forecast }` periods from the 24-hour forecast, for the nearest region                                                                 |
| `daily_forecast`         | list          | `{ date, forecast, temperature_low_c, temperature_high_c }` from the 4-day outlook                                                              |

Where each value comes from is in [Weather data](/architecture/weather-data/#what-one-refresh-fetches).

## How the UI labels values

The frontend turns some numbers into words (in `frontend/src/components/Tiles.tsx`):

| Value | Bands                                                                                      |
| ----- | ------------------------------------------------------------------------------------------ |
| PSI   | 0–50 Good, 51–100 Moderate, 101–200 Unhealthy, 201–300 Very Unhealthy, above 300 Hazardous |
| PM2.5 | 0–55 Normal, 56–150 Elevated, 151–250 High, above 250 Very high                            |
| UV    | 0–2 Low, 3–5 Moderate, 6–7 High, 8–10 Very High, 11 and above Extreme                      |
| Wind  | knots × 1.852 = km/h                                                                       |

## Changing the schema

Edit `schema.ts`, run `npm run db:generate`, and restart the server. Never edit `backend/drizzle/` by hand. See [Development](/guides/development/#changing-the-database).

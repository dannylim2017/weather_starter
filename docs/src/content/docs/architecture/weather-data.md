---
title: Weather data
description: How the backend calls data.gov.sg, picks the nearest station, area and region, and survives rate limits and partial failures.
sidebar:
  order: 3
---

All weather comes from Singapore's [data.gov.sg](https://data.gov.sg) real-time APIs, published by NEA. `backend/src/weather.ts` holds the client, `SingaporeWeatherClient`. Its main method, `getCurrentWeather(latitude, longitude, previous?)`, returns one `WeatherSnapshot`.

## What one refresh fetches

The calls run **one after another, never in parallel**. Without an API key data.gov.sg rate-limits bursts, and parallel calls would leave most fields empty.

```mermaid
sequenceDiagram
  participant C as SingaporeWeatherClient
  participant V2 as api-open.data.gov.sg (v2)
  participant V1 as api.data.gov.sg (v1)

  C->>V2: two-hr-forecast
  Note right of C: condition, area, valid period
  C->>V2: air-temperature
  C->>V2: relative-humidity
  C->>V2: rainfall
  C->>V2: wind-speed
  C->>V2: wind-direction
  Note right of C: nearest station for each reading
  C->>V2: uv
  Note right of C: island-wide UV index
  C->>V2: psi
  C->>V2: pm25
  Note right of C: nearest of 5 regions
  C->>V2: twenty-four-hr-forecast
  Note right of C: high, low, periods for the region
  C->>V1: 4-day-weather-forecast
  Note right of C: daily outlook
```

| Snapshot fields                                         | Endpoint                                           | How the value is chosen                                  |
| ------------------------------------------------------- | -------------------------------------------------- | -------------------------------------------------------- |
| `condition`, `area`, `valid_period_text`, `observed_at` | `/v2/real-time/api/two-hr-forecast`                | Nearest forecast area (about 47 named areas)             |
| `temperature_c`                                         | `/v2/real-time/api/air-temperature`                | Nearest station with a reading                           |
| `humidity_percent`                                      | `/v2/real-time/api/relative-humidity`              | Nearest station with a reading                           |
| `rainfall_mm`                                           | `/v2/real-time/api/rainfall`                       | Nearest rain gauge with a reading (last 5 min)           |
| `wind_speed_knots`                                      | `/v2/real-time/api/wind-speed`                     | Nearest station with a reading                           |
| `wind_direction_degrees`                                | `/v2/real-time/api/wind-direction`                 | Nearest station with a reading                           |
| `uv_index`                                              | `/v2/real-time/api/uv`                             | Latest island-wide value                                 |
| `psi_twenty_four_hourly`, `air_quality_region`          | `/v2/real-time/api/psi`                            | Nearest of north, south, east, west, central             |
| `pm25_one_hourly`                                       | `/v2/real-time/api/pm25`                           | Same region as PSI                                       |
| `forecast_low_c`, `forecast_high_c`, `forecast_periods` | `/v2/real-time/api/twenty-four-hr-forecast`        | Island-wide high and low, periods for the nearest region |
| `daily_forecast`                                        | `/v1/environment/4-day-weather-forecast` (v1 host) | Island-wide                                              |

That's 10 calls to the v2 host plus 1 to the v1 host. `source` is always `api-open.data.gov.sg`.

## Nearest station, area and region

"Nearest" uses the squared distance in degrees, `(Δlat)² + (Δlon)²`. That's fine at Singapore's size.

```mermaid
flowchart LR
  Point["Saved location<br/>lat, lon"]
  Point --> Area["2-hour forecast<br/>nearest area centre"]
  Point --> Station["Readings<br/>nearest station that<br/>reported a value"]
  Point --> Region["PSI and PM2.5<br/>nearest region from<br/>the API's metadata"]
  Point --> Region24["24-hour forecast<br/>nearest of 5 fixed<br/>region centres"]
```

- **Stations:** only stations that reported a value in the latest reading count, so a station that's offline is skipped and the next nearest is used.
- **Areas:** the same `nearestForecastArea()` serves the weather snapshot and `POST /api/areas/nearest`, so "Use my location" and the snapshot always agree on the area. If the nearest area has no forecast in the latest item, the first area's forecast is used.
- **24-hour forecast regions:** the response has no coordinates for its regions, so the client uses fixed centre points for west, north, central, south and east. If the nearest region has no text for a period, central is used.

## Partial failures

Each of the 11 calls can fail on its own. A failure leaves only its own fields empty (`null`, or an empty list) and the rest of the snapshot is still saved.

```mermaid
flowchart TB
  Start["getCurrentWeather()"] --> Calls["Run the 11 calls,<br/>collect each result"]
  Calls --> All{"Did every call fail?"}
  All -->|yes| Throw["Throw WeatherProviderError<br/>refresh answers 502,<br/>saved snapshot untouched"]
  All -->|no| Fc{"2-hour forecast loaded?"}
  Fc -->|yes| UseNew["Use the new condition,<br/>area and valid period"]
  Fc -->|no| Prev{"Saved snapshot has<br/>an observed_at?"}
  Prev -->|yes| Keep["Keep the saved condition,<br/>area, valid period<br/>and observed_at"]
  Prev -->|no| Unavail["condition: Unavailable"]
  UseNew --> Fill["Fill in every reading<br/>and forecast that loaded"]
  Keep --> Fill
  Unavail --> Fill
  Fill --> Save["Return the snapshot"]
```

Keeping the last good 2-hour forecast matters because that call is the one most often lost to the rate limit. Without it, a refresh would wipe a good condition and replace it with _Unavailable_.

## Rate limits and retries

Without an API key, the v2 API allows **6 calls per 10 seconds**. A refresh makes 10, so the later ones usually get HTTP 429. Each call is retried like this:

```mermaid
stateDiagram-v2
  [*] --> Request
  Request --> Done: 2xx
  Request --> Wait: 429, tries 1-2
  Wait --> Request: after 10.5 s
  Request --> Failed: 429 on try 3
  Request --> Failed: other error or 8 s timeout
  Done --> [*]
  Failed --> [*]
```

The wait is just over the 10-second window, so a retry never lands in the same window. A refresh without a key therefore takes about 11 seconds, and more when several locations refresh in a row on page load.

With `WEATHER_API_KEY` set (see [Configuration](/reference/configuration/)), every request carries an `x-api-key` header and the limit rises to 12 calls per 10 seconds. HTTP 401 and 403 become _Weather provider rejected request (check API key)_.

Every request also sends `Accept: application/json` and the `User-Agent` `weather-starter/0.1 (educational project)`.

## Not used yet

data.gov.sg also publishes lightning and heat stress (WBGT), at `/v2/real-time/api/weather?api=lightning` and `?api=wbgt`. The app doesn't call them.

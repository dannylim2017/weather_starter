# data.gov.sg weather endpoints: response shapes

Samples trimmed from live responses fetched on 2026-12-11. Arrays are cut to one
element; the comment says how many there were. Run `scripts/probe.mjs` to see
today's shape before relying on a field that isn't listed here.

"Used" says which `SingaporeWeatherClient` method reads it, if any.

## Contents

- v2 envelope and errors
- Station readings: air-temperature, relative-humidity, rainfall, wind-speed, wind-direction
- two-hr-forecast
- twenty-four-hr-forecast
- four-day-outlook (v2) and 4-day-weather-forecast (v1)
- uv
- psi and pm25
- weather?api=lightning and weather?api=wbgt
- Not available

## v2 envelope and errors

Every v2 response:

```json
{ "code": 0, "data": { ... }, "errorMsg": "" }
```

Unknown route (HTTP 200 or 404 depending on route, always `code != 0`):

```json
{ "code": 28, "name": "NOT_FOUND", "data": null, "errorMsg": "Route not found" }
```

## Station readings

`GET /v2/real-time/api/{air-temperature | relative-humidity | rainfall | wind-speed | wind-direction}`
Used: `fetchNearestReading()`.

```json
{
  "code": 0,
  "data": {
    "stations": [
      {
        "id": "S109",
        "deviceId": "S109",
        "name": "Ang Mo Kio Avenue 5",
        "location": { "latitude": 1.3793, "longitude": 103.85 }
      }
    ],
    "readings": [
      { "timestamp": "2026-12-11T14:13:00+08:00", "data": [{ "stationId": "S109", "value": 33.9 }] }
    ],
    "readingType": "DBT 1M F",
    "readingUnit": "deg C"
  },
  "errorMsg": ""
}
```

| Endpoint          | Stations | `readingType`                   | `readingUnit` | Cadence     |
| ----------------- | -------- | ------------------------------- | ------------- | ----------- |
| air-temperature   | ~17      | `DBT 1M F`                      | `deg C`       | 1 min       |
| relative-humidity | ~17      | `RH 1M F`                       | `percentage`  | 1 min       |
| rainfall          | ~90      | `TB1 Rainfall 5 Minute Total F` | `mm`          | 5 min total |
| wind-speed        | ~17      | `Wind Speed AVG(S)10M M1M`      | `knots`       | 1 min       |
| wind-direction    | ~17      | `Wind Dir AVG (S) 10M M1M`      | `degrees`     | 1 min       |

Without `?date`, `readings` has one entry (the latest). With `?date=YYYY-MM-DD`
it has a page of that day (25 per page seen), newest first, and
`data.paginationToken` for the next page.

## two-hr-forecast

`GET /v2/real-time/api/two-hr-forecast`. Used: `fetchLatestForecastPayload()` + `snapshotFromPayload()`.
Note the snake_case, unlike other v2 endpoints, and the plain-string forecast.

```json
{
  "code": 0,
  "data": {
    "area_metadata": [
      { "name": "Ang Mo Kio", "label_location": { "latitude": 1.375, "longitude": 103.839 } }
    ],
    "items": [
      {
        "update_timestamp": "2026-12-11T14:06:57+08:00",
        "timestamp": "2026-12-11T14:00:00+08:00",
        "valid_period": {
          "start": "2026-12-11T14:00:00+08:00",
          "end": "2026-12-11T16:00:00+08:00",
          "text": "2.00 pm to 4.00 pm"
        },
        "forecasts": [{ "area": "Ang Mo Kio", "forecast": "Partly Cloudy (Day)" }]
      }
    ]
  },
  "errorMsg": ""
}
```

47 areas. The client also accepts `area_metadata`/`items` at the top level (old v1 shape).

## twenty-four-hr-forecast

`GET /v2/real-time/api/twenty-four-hr-forecast`. Used: `fetchTwentyFourHourForecast()`
(reads `general.temperature`, `periods[].timePeriod.text`, `periods[].regions[region].text`).

```json
{
  "code": 0,
  "data": {
    "records": [
      {
        "date": "2026-12-11",
        "updatedTimestamp": "2026-12-11T11:41:09+08:00",
        "timestamp": "2026-12-11T11:34:00+08:00",
        "general": {
          "forecast": { "code": "TL", "text": "Thundery Showers" },
          "relativeHumidity": { "high": 95, "low": 60, "unit": "Percentage" },
          "temperature": { "high": 35, "low": 25, "unit": "Degrees Celsius" },
          "validPeriod": {
            "start": "2026-12-11T12:00:00+08:00",
            "end": "2026-12-12T12:00:00+08:00",
            "text": "12 PM 11 Dec to 12 PM 12 Dec"
          },
          "wind": { "direction": "NE", "speed": { "high": 15, "low": 5 } }
        },
        "periods": [
          {
            "timePeriod": {
              "start": "2026-12-11T12:00:00+08:00",
              "end": "2026-12-11T18:00:00+08:00",
              "text": "Midday to 6 pm 11 Dec"
            },
            "regions": {
              "central": { "code": "TL", "text": "Thundery Showers" },
              "east": { "code": "TL", "text": "Thundery Showers" },
              "north": { "code": "TL", "text": "Thundery Showers" },
              "south": { "code": "TL", "text": "Thundery Showers" },
              "west": { "code": "TL", "text": "Thundery Showers" }
            }
          }
        ]
      }
    ]
  },
  "errorMsg": ""
}
```

3 periods. No region coordinates in the response; the client uses `defaultRegions()`.
The README lists this as the v1 `/v1/environment/24-hour-weather-forecast`; that
v1 route still answers (with plain-string `regions` values and `time` instead of
`timePeriod`), but the code uses v2.

## Four-day forecast

### v1 (what the app uses)

`GET https://api.data.gov.sg/v1/environment/4-day-weather-forecast`. Used: `fetchFourDayForecast()`.
No envelope, no `code` check.

```json
{
  "items": [
    {
      "update_timestamp": "2026-12-11T05:41:24+08:00",
      "timestamp": "2026-12-11T05:36:00+08:00",
      "forecasts": [
        {
          "date": "2026-12-12",
          "forecast": "Afternoon thundery showers",
          "relative_humidity": { "high": 95, "low": 60 },
          "temperature": { "high": 34, "low": 25 },
          "timestamp": "2026-12-12T00:00:00+08:00",
          "wind": { "direction": "NE", "speed": { "high": 15, "low": 5 } }
        }
      ]
    }
  ],
  "api_info": { "status": "healthy" }
}
```

4 days, starting tomorrow.

### v2 equivalent (not used)

`GET /v2/real-time/api/four-day-outlook`

```json
{
  "code": 0,
  "data": {
    "records": [
      {
        "date": "2026-12-11",
        "updatedTimestamp": "2026-12-11T05:41:22+08:00",
        "timestamp": "2026-12-11T05:36:00+08:00",
        "forecasts": [
          {
            "day": "Saturday",
            "timestamp": "2026-12-12T00:00:00+08:00",
            "forecast": {
              "code": "TL",
              "summary": "Afternoon thundery showers",
              "text": "Thundery Showers"
            },
            "relativeHumidity": { "high": 95, "low": 60, "unit": "Percentage" },
            "temperature": { "high": 34, "low": 25, "unit": "Degrees Celsius" },
            "wind": { "direction": "NE", "speed": { "high": 15, "low": 5 } }
          }
        ]
      }
    ]
  },
  "errorMsg": ""
}
```

No `date` per forecast: derive it from `timestamp`. v1's `forecast` string is v2's `forecast.summary`.

## uv

`GET /v2/real-time/api/uv`. Used: `fetchUvIndex()` (takes `index[0]`).

```json
{
  "code": 0,
  "data": {
    "records": [
      {
        "date": "2026-12-11",
        "updatedTimestamp": "2026-12-11T14:11:14+08:00",
        "timestamp": "2026-12-11T14:00:00+08:00",
        "index": [{ "hour": "2026-12-11T14:00:00+08:00", "value": 8 }]
      }
    ]
  },
  "errorMsg": ""
}
```

`index` is hourly from 07:00 to now, **newest first** (14:00=8, 13:00=9, …, 07:00=0).
Island-wide; no location.

## psi and pm25

`GET /v2/real-time/api/psi`, `GET /v2/real-time/api/pm25`. Used: `fetchAirQuality()`
(reads `psi_twenty_four_hourly` and `pm25_one_hourly`).

```json
{
  "code": 0,
  "data": {
    "regionMetadata": [
      { "name": "north", "labelLocation": { "latitude": 1.41803, "longitude": 103.82 } }
    ],
    "items": [
      {
        "date": "2026-12-11",
        "updatedTimestamp": "2026-12-11T14:15:51+08:00",
        "timestamp": "2026-12-11T14:00:00+08:00",
        "readings": {
          "psi_twenty_four_hourly": {
            "north": 52,
            "south": 42,
            "west": 44,
            "east": 49,
            "central": 51
          }
        }
      }
    ]
  },
  "errorMsg": ""
}
```

5 regions. `pm25` has only `pm25_one_hourly` in `readings`. `psi` has these keys,
each a `{ north, south, east, west, central }` map:
`psi_twenty_four_hourly`, `pm25_twenty_four_hourly`, `pm10_twenty_four_hourly`,
`so2_twenty_four_hourly`, `no2_one_hour_max`, `co_eight_hour_max`,
`o3_eight_hour_max`, `pm25_sub_index`, `pm10_sub_index`, `so2_sub_index`,
`co_sub_index`, `o3_sub_index`.

## lightning and wbgt (not used)

Both go through one generic route. `/v2/real-time/api/lightning` and `/wbgt` return "Route not found".

`GET /v2/real-time/api/weather?api=lightning`

```json
{
  "code": 0,
  "data": {
    "records": [
      {
        "datetime": "2026-12-11T14:16:00+08:00",
        "item": {
          "type": "observation",
          "isStationData": false,
          "readings": [
            {
              "location": { "latitude": "1.0230", "longitude": "104.2914" },
              "type": "C",
              "text": "Cloud to Cloud",
              "datetime": "2026-12-11T14:14:03.044+08:00"
            }
          ]
        }
      }
    ]
  },
  "errorMsg": ""
}
```

`type` is `C` (cloud to cloud) or `G` (cloud to ground). Strikes can be outside
Singapore (this one is over the Riau islands). `readings` can be empty when there
is no lightning.

`GET /v2/real-time/api/weather?api=wbgt` (Wet Bulb Globe Temperature, heat stress)

```json
{
  "code": 0,
  "data": {
    "records": [
      {
        "datetime": "2026-12-11T14:00:00+08:00",
        "updatedTimestamp": "2026-12-11T14:10:04+08:00",
        "item": {
          "type": "observation",
          "isStationData": true,
          "readings": [
            {
              "station": {
                "id": "S124",
                "name": "Upper Changi Road North",
                "townCenter": "Changi Meteorological Station"
              },
              "location": { "latitude": "1.36777", "longitude": "103.982262" },
              "wbgt": "31.2",
              "heatStress": "Moderate"
            }
          ]
        }
      }
    ]
  },
  "errorMsg": ""
}
```

29 stations. Coordinates and `wbgt` are **strings**. `heatStress` is `Low`, `Moderate` or `High`.

## Not available

- `/v2/real-time/api/lightning`, `/v2/real-time/api/wbgt`: route not found (use `weather?api=` above).
- No rate-limit headers on any response. Over the limit (6 v2 calls per 10 s
  without a key) you get HTTP 429 and
  `{ "code": 24, "name": "TOO_MANY_REQUESTS", "data": null, "errorMsg": "Rate limit exceeded. Please try again in 10 seconds and sign up for an API key for higher rate limits. ..." }`.

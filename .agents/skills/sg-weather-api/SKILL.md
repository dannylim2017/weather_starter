---
name: sg-weather-api
description: How the Singapore data.gov.sg weather and air-quality API works (api-open.data.gov.sg v2 and api.data.gov.sg v1) and how this repo's SingaporeWeatherClient in backend/src/weather.ts calls it. Use this whenever a task touches weather data in this project: adding or changing a data.gov.sg endpoint (rainfall, temperature, humidity, wind, UV, PSI, PM2.5, 2-hour/24-hour/4-day forecasts, lightning, WBGT heat stress), adding a field to WeatherSnapshot, debugging empty or null weather values, HTTP 429 rate limits, a 502 on refresh, mocking data.gov.sg in Vitest, or answering "what does the NEA/data.gov.sg API return for X", even if the user doesn't say "data.gov.sg".
---

# Singapore weather API (data.gov.sg)

This app gets all its weather from Singapore's open data API, run for NEA (the
National Environment Agency). The client is `SingaporeWeatherClient` in
`backend/src/weather.ts`. Tests are in `backend/src/weather.test.ts`.

For the full response shape of each endpoint, read `references/endpoints.md`.
To check what an endpoint returns right now, run the probe script (below)
rather than guessing: the API has changed shape before (v1 to v2), and the
README's endpoint table is partly out of date.

## The two hosts

| Host                           | Version                        | Used for                             |
| ------------------------------ | ------------------------------ | ------------------------------------ |
| `https://api-open.data.gov.sg` | v2, `/v2/real-time/api/<name>` | everything except the 4-day forecast |
| `https://api.data.gov.sg`      | v1, `/v1/environment/<name>`   | `4-day-weather-forecast` only        |

The two versions differ in ways that cause bugs:

- **v2 wraps the payload** in `{ code, data, errorMsg }`. `code: 0` means success;
  anything else is an error even when the HTTP status is 200 (for example
  `{ code: 28, name: "NOT_FOUND", errorMsg: "Route not found" }`). The client
  checks `payload.code !== 0` and throws `WeatherProviderError`. v1 has no
  envelope: `items` is at the top level, plus `api_info.status`.
- **v2 is mostly camelCase** (`updatedTimestamp`, `regionMetadata`,
  `labelLocation`, `timePeriod`), but the 2-hour forecast keeps v1's snake_case
  (`area_metadata`, `label_location`, `update_timestamp`, `valid_period`).
  Check the reference file for each endpoint rather than assuming.
- **v2 forecast text is an object**, `{ code: "TL", text: "Thundery Showers" }`,
  where v1 had a plain string. The 2-hour forecast is the exception: still a string.

A v2 four-day endpoint exists (`/v2/real-time/api/four-day-outlook`) and returns
the same data as the v1 one in the v2 shape. The app still uses v1 for this.
Moving to v2 would remove the second host, but it changes parsing and the test
fixture, so treat it as a deliberate change, not a drive-by.

## Rate limits and API keys

No key is needed, but the limits are low. From
<https://guide.data.gov.sg/developer-guide/api-overview/api-rate-limits>,
calls per **10-second window** for the v2 real-time API:

| No key | Dev key | Prod key |
| ------ | ------- | -------- |
| 6      | 12      | 30       |

Over the limit you get HTTP 429 with
`{ "code": 24, "name": "TOO_MANY_REQUESTS", "errorMsg": "Rate limit exceeded. Please try again in 10 seconds ..." }`.
There is no `Retry-After` or quota header.

**One refresh makes 10 v2 calls** (2-hour forecast, 5 station readings, UV,
PSI, PM2.5, 24-hour), so without a key the 7th call onward is refused until
the window resets. That is usually UV, then PSI/PM2.5. Checked 2026-12-11: six
calls in a row succeed and the seventh gets 429, every time.

- `getCurrentWeather()` fetches its sources **one after another**, on purpose.
  Parallel calls hit the limit even sooner. Don't turn it into `Promise.all`.
- `fetchJson()` retries a 429 after waiting **10.5 s** (just over the window),
  up to 3 attempts in all; other errors are not retried. The wait is the
  `rateLimitWaitMs` client option (tests pass `0`, or use fake timers). So a
  refresh takes about 11 s without a key, and back-to-back refreshes longer.
  Before 2026-12-11 the waits were 1 s/2 s/3 s, too short for the window, and UV
  often came back `null`; see `docs/DECISIONS.md` #10. Don't shorten the wait
  below 10 s.
- An optional key is read from `WEATHER_API_KEY` (see `.env.example`) and sent
  as the `x-api-key` header. 401/403 become "rejected request (check API key)".
  A Dev key (12 per 10 s) fits one refresh but not several in a row, which the
  frontend's stale-location refresh does.
- When probing by hand, remember your own calls use up the same 6-per-10-s
  allowance as the app's.

Each request times out after 8 s (`timeoutMs`). A network failure or timeout
becomes `WeatherProviderError('Unable to reach weather provider')`.

## How the client turns responses into a snapshot

`getCurrentWeather(lat, lon)` returns a `WeatherSnapshot`. Each source is
settled separately, so one failing source leaves its fields `null` and the rest
still fill in. Only when **every** source fails does it throw, which makes
refresh return 502 instead of overwriting saved data with "Unavailable".
Exception: if the 2-hour forecast call fails, refresh keeps the location's saved
`condition`, `area`, `valid_period_text` and `observed_at` (the `previous`
argument, `docs/DECISIONS.md` #11) instead of clearing them.

Location matching, all using squared lat/lon distance (fine at Singapore's scale):

| Data                                                        | Matched by                                                                                                                              | Field picked                                                                                     |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 2-hour forecast                                             | nearest of ~47 named areas in `area_metadata`, via `nearestForecastArea()` (falls back to the first forecast)                           | `condition`, `area`, `valid_period_text`, `observed_at`                                          |
| temperature, humidity, rainfall, wind speed, wind direction | nearest **station that has a value** in the latest reading                                                                              | `temperature_c`, `humidity_percent`, `rainfall_mm`, `wind_speed_knots`, `wind_direction_degrees` |
| PSI, PM2.5                                                  | nearest of 5 regions (`north`, `south`, `east`, `west`, `central`) in `regionMetadata`                                                  | `psi_twenty_four_hourly`, `pm25_one_hourly`, `air_quality_region`                                |
| 24-hour forecast                                            | nearest of the same 5 regions, from the hard-coded `defaultRegions()` (the response has no region coordinates); falls back to `central` | `forecast_low_c`, `forecast_high_c`, `forecast_periods`                                          |
| UV                                                          | island-wide, no matching                                                                                                                | `uv_index`                                                                                       |
| 4-day forecast                                              | island-wide                                                                                                                             | `daily_forecast`                                                                                 |

`nearestForecastArea()` is the one nearest-area calculation: the weather
snapshot and `POST /api/areas/nearest` (`backend/src/routes/areas.ts`, the
"Use my location" button) both use it. That route gets the area list from
`getForecastAreas()` and caches it in memory for 24 hours (`docs/DECISIONS.md`
#12). `isInSingapore()` holds the Singapore bounds for both routes.

## Gotchas worth knowing before you write parsing code

- **Newest first.** `readings[0]`, `items[0]`, `records[0]` and UV `index[0]`
  are the latest. UV `index` is hourly back to 07:00, newest first.
- **Each reading endpoint has its own station list.** Rainfall has ~90 stations;
  temperature, humidity and wind have ~17, and the IDs only partly overlap. A
  station can appear in `stations` with no value in the reading, which is why
  `nearestStation()` skips stations without a value. Don't reuse one endpoint's
  nearest station for another.
- **Numbers can be strings.** Coordinates and values are typed `number | string`
  and go through `Number()` / `numberOrNull()`. Lightning and WBGT send
  coordinates and `wbgt` as strings for real.
- **Rainfall is a 5-minute total** (`readingType: "TB1 Rainfall 5 Minute Total F"`),
  not today's total. Use the `readingUnit`/`readingType` fields to check units:
  wind speed is knots, direction is degrees, temperature is deg C.
- **Times are Singapore time** with an explicit `+08:00` offset. Keep the offset
  when storing or comparing; don't strip it to a bare local time.
- **2-hour forecast text has "(Day)"/"(Night)" suffixes**, such as
  "Partly Cloudy (Day)". The Adaptive Weather theme relies on them
  (`frontend/src/adaptiveSky.ts`), so don't strip them in the backend.
- **Empty is normal.** At night or during an NEA outage a list can be empty; the
  client returns `null` values rather than throwing for a reading with no data.
- **History:** most v2 real-time endpoints take `?date=YYYY-MM-DD` (or a full
  timestamp) and then return a page of that day's readings (newest first) plus
  `data.paginationToken`. For the next page send the same `date` **and**
  `paginationToken=...`; the token alone is ignored and you get the latest
  reading. The last page has no token. The app doesn't use history yet.
- **Lightning and WBGT** live behind one generic route:
  `/v2/real-time/api/weather?api=lightning` and `?api=wbgt`. The obvious
  `/v2/real-time/api/lightning` returns `code: 28` "Route not found".

## Probing the live API

`scripts/probe.mjs` fetches endpoints one at a time (with a pause between them)
and prints the shape of each response, with long arrays cut to their first
element and a count. Run it from the repo root:

```bash
node .agents/skills/sg-weather-api/scripts/probe.mjs uv psi
node .agents/skills/sg-weather-api/scripts/probe.mjs "weather?api=wbgt"
node .agents/skills/sg-weather-api/scripts/probe.mjs "air-temperature?date=2026-12-10"
node .agents/skills/sg-weather-api/scripts/probe.mjs v1:4-day-weather-forecast
node .agents/skills/sg-weather-api/scripts/probe.mjs --raw two-hr-forecast   # full JSON
```

A bare name goes to the v2 host; `v1:<name>` goes to the v1 host; a full URL is
used as is. It sends `x-api-key` if `WEATHER_API_KEY` is set in the environment.

## Changing or adding a data source

1. Probe the endpoint and note the exact field names, units and which list is newest.
2. Add a `fetchX()` method to `SingaporeWeatherClient` with a payload interface
   whose fields are all optional, check `code`, and go through `this.fetchJson()`
   so it gets the timeout, headers and 429 retry.
3. Add it to `getCurrentWeather()` as one more sequential `await settle(...)`
   and to the `results` array, so it counts toward "every source failed".
4. Add a test in `weather.test.ts`. The existing `respond({...})` helper mocks
   `fetch` by URL suffix (`url.endsWith('/<route>')`), so a route with a query
   string such as `weather?api=wbgt` needs the key written to match that suffix.
   Tests never hit the network.

A new field on `WeatherSnapshot` is not just a backend change. It also needs a
column in `backend/src/schema.ts` (then `npm run db:generate`; never hand-edit
`backend/drizzle/`), the route in `backend/src/routes/locations.ts`, and the
frontend types in `frontend/src/types.ts`. That changes the `/api/locations*`
response, and `AGENTS.md` says not to change that API shape without being
asked, so confirm with the user before adding fields. Changing refresh behaviour
is also an ask-first item.

Then run `npm test` and `npx tsc --noEmit -p frontend`, and update `docs/STATUS.md`.

## Official docs

- Collections: <https://data.gov.sg/collections/realtime-weather-readings/view>,
  <https://data.gov.sg/collections/weather-forecast/view>
- API guide: <https://guide.data.gov.sg/developer-guide/real-time-apis>

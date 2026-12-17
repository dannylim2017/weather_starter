# Spec: Use my location

Status: done (2026-12-17, branch `feat/use-my-location`; see `docs/STATUS.md`)

Source: `/grill-me` session on 2026-12-17 (15 decisions, all accepted as recommended), then `/to-spec`. README Feature Task 2.

## Problem Statement

Adding a location means typing a latitude and longitude by hand. Most people don't know their coordinates, so to see the weather where they are they have to look them up elsewhere, copy two numbers across, and hope they typed them right. The app knows Singapore's forecast areas, but there is no way to say "just use where I am".

## Solution

A "Use my location" button next to "Add Location". One click asks the browser for the user's position (the browser's own permission prompt is the only confirmation), finds the nearest Singapore forecast area, and adds that area as a location, then selects it, just as if it had been typed in. The saved point is the forecast area's centre, not the user's exact position, so the location stands for "Bishan", not for someone's home. If the area is already in the list, the app selects it and says so instead of adding a copy. Clear messages cover being outside Singapore, a blocked permission, no position and a timeout. It works on `http://localhost` and `http://*.localhost` without HTTPS; on pages where the browser blocks location access, the button is disabled and explains why.

## User Stories

1. As a user, I want a "Use my location" button next to "Add Location", so that I can add where I am in one click without opening the form.
2. As a user, I want the browser to ask for my permission before my position is read, so that I stay in control of sharing it.
3. As a user, I want the location to be added straight after I allow access, so that I don't have to confirm twice.
4. As a user, I want the app to pick the nearest Singapore forecast area to me, so that the location matches the areas the forecast uses.
5. As a user, I want the new location to show the area's name (e.g. "Bishan"), so that I recognise it in the sidebar, the hero and the map.
6. As a user, I want the newly added location to be selected, so that I immediately see its weather.
7. As a privacy-conscious user, I want only the area's centre point to be saved, so that my exact home position is never stored.
8. As a privacy-conscious user, I want my exact position kept out of the server log, so that it isn't written to disk anywhere.
9. As a privacy-conscious user, I want the app's activity events to record only the outcome and area name, so that no coordinates are logged.
10. As a user who already added this area, I want the existing location to be selected instead of a duplicate being added, so that my list stays clean.
11. As a user who already added this area, I want a short neutral note such as "Bishan is already in your list", so that I understand why nothing new appeared.
12. As a user, I want that note to clear itself after a few seconds or on my next action, so that it doesn't linger.
13. As a user who typed in a point in Bishan by hand earlier, I want "Use my location" in Bishan to select that location, so that areas are matched by name, not exact coordinates.
14. As a user outside Singapore, I want to be told "You appear to be outside Singapore", so that I know why nothing was added.
15. As a user who blocked location access, I want a message telling me to allow it in my browser's site settings, so that I know how to fix it.
16. As a user whose device can't find a position, I want "Couldn't find your position. Try again.", so that I know to retry.
17. As a user on a slow or indoor connection, I want the lookup to give up after about 10 seconds with a timeout message, so that the button doesn't spin forever.
18. As a user, I want the button to read "Locating…" and be disabled while it works, so that I don't trigger it twice.
19. As a user who clicked a moment ago, I want a recent position (up to 5 minutes old) to be reused, so that a second click is fast.
20. As a user on a laptop or phone, I want standard accuracy rather than high accuracy, so that it's quick and easy on the battery; area-level precision is enough.
21. As a developer running the app at `http://weather-starter.localhost:1355` or `http://localhost:3000`, I want the button to work without HTTPS, so that local development needs no certificates.
22. As a user opening the app over plain HTTP from another device on the LAN, I want the button visible but disabled with "Location needs HTTPS or localhost", so that I understand why it doesn't work there.
23. As a user, I want the button to look like the "Add Location" button in every theme, so that it fits whichever theme I chose.
24. As a user, I want the map to fit the new location the same way it does after a manual add, so that behaviour is consistent.
25. As a user, I want the "Location added, but weather could not load" message to appear if the weather fetch fails after adding, so that the experience matches a manual add.
26. As a user clicking several times in a session, I want later clicks to be fast, so that the area lookup doesn't add the data.gov.sg rate-limit wait each time.
27. As a user, I want the feature to keep working if data.gov.sg is briefly down after the area list was loaded once, so that a temporary outage doesn't break it.
28. As a user, I want a clear error if the area list has never loaded and data.gov.sg is down, so that I know the problem is upstream.
29. As a user whose area was saved under a different name in a rare forecast gap, I want a duplicate error from adding to be treated as "already in your list", so that I'm not shown a confusing error.
30. As a developer, I want the existing locations API to stay exactly as it is, so that nothing else relying on it changes.
31. As a developer, I want the nearest-area logic to exist once on the backend, so that the frontend and the saved weather never disagree about which area is nearest.

## Implementation Decisions

- **Saved point:** the nearest forecast area's centre point (the `label_location` data.gov.sg publishes for the area), never the raw position. Saving goes through the existing create-location API unchanged, so validation, duplicate detection, weather fetch, `weather_error` and auto-selection behave exactly as for a manual add.
- **New endpoint:** `POST /api/areas/nearest`, body `{ latitude, longitude }`, response `{ name, latitude, longitude }` (the area's centre). POST with a body rather than GET with a query string, because the request logger writes full URLs to the app log and a body keeps the exact position out of it.
  - 422 with a `detail` message when the coordinates are missing or not numbers (same wording style as the locations API).
  - 422 with "You appear to be outside Singapore" when the position is outside the existing Singapore box (latitude 1.1–1.5, longitude 103.6–104.1, inclusive), the same bounds the locations API enforces.
  - 502 with the provider's message when the area list can't be loaded and none is cached, matching how refresh reports provider errors.
  - `/api/locations*` is not changed.
- **Nearest-area logic:** reuse the backend's existing nearest-area calculation (squared distance in degrees over the 2-hour-forecast area metadata), exposed so the endpoint and the weather snapshot share one implementation.
- **Area source in the weather client:** the injectable weather client gains one method that returns the forecast area list (name and centre point), backed by the existing 2-hour-forecast call's area metadata.
- **Area list cache:** kept in memory on the backend for 24 hours. After expiry, a refresh is attempted; if it fails, the old list keeps being used. A 502 is only returned when no list has ever been loaded. The cache takes an injectable clock so expiry is testable.
- **Frontend orchestration:** one plain function decides the whole flow and returns a single outcome. Its inputs are passed in: get the position, find the nearest area, the current saved locations, add a location. Outcomes:
  - **added:** the new location, which the store then selects.
  - **already saved:** the existing location, which the store selects, plus the neutral note.
  - **outside Singapore:** the backend's 422 for out-of-bounds positions.
  - **permission denied**, **no position** and **timed out:** mapped from the browser's three geolocation error codes.
  - **other error:** any other failure, with its message.
  - "Already saved" means a saved location whose area name equals the nearest area's name. A 409 from adding also counts as "already saved"; the store selects the location with the same coordinates.
- **Geolocation options:** standard accuracy, 10-second timeout, positions up to 5 minutes old accepted.
- **Button:** sits next to "Add Location", copies its exact classes (so all 19 themes restyle it with no CSS changes), shows "Locating…" and is disabled while running. When the page isn't a secure context (`window.isSecureContext` false) or geolocation is missing, it's disabled with the tooltip "Location needs HTTPS or localhost". No HTTPS setup.
- **Messages:** errors use the existing error area. "Already in your list" is a small neutral message under the button, reusing existing muted-text classes, cleared after a few seconds or on the next action.
- **Activity events:** sent through the existing frontend log endpoint, carrying only the outcome and area name, never coordinates.
- **Docs:** README (Feature Task 2 done, new endpoint documented), `docs/STATUS.md`, and a `docs/DECISIONS.md` entry recording the saved point, the name-based duplicate rule and the POST-for-privacy choice.

## Testing Decisions

- **What makes a good test here:** it checks what a caller can observe (HTTP status and body, the outcome the orchestration function returns, what the user sees), not how it is computed internally. No tests reach into private helpers.
- **Seam 1, backend HTTP API (existing seam):** supertest against the full Express app with an injected fake weather client, exactly like the existing locations API tests (temp SQLite database, fake client, `resetStore` before each test). Covers:
  - the nearest area chosen from a fake area list, and its centre point returned
  - 422 for missing, non-numeric and outside-Singapore positions (including the box edges)
  - 502 when the fake client fails with nothing cached
  - the cache: a second request makes no client call; after 24 hours (fake clock) the list is fetched again; an expired list is still served when the refetch fails
  - the locations API is unchanged (the existing suite keeps passing)
- **Seam 2, frontend orchestration function (new seam):** plain Vitest tests in the node environment with fakes for each input, like the existing frontend test (`weatherAge`). Covers every outcome (added, already saved by name, already saved via a 409, outside Singapore, permission denied, no position, timed out, other error) and that the agreed messages and geolocation options are used.
- **End-to-end check (not in `npm test`):** `agent-browser` with `set geo`: a Singapore position, an area that's already saved, an outside-Singapore position and blocked permission; the "Locating…" state and the neutral note; Apple plus one light and one dark theme.
- **No new dependencies:** no jsdom or testing-library (adding dependencies is ask-first in `AGENTS.md`).
- **Done means:** `npm test` passes, `npm run lint` is clean, `npx tsc --noEmit -p frontend` is clean, the browser check passes, and `docs/STATUS.md` is updated.

## Out of Scope

- HTTPS setup (for example Portless with `PORTLESS_HTTPS=1`) or making the button work from other devices over plain HTTP.
- Watching the position continuously or updating a location as the user moves.
- High-accuracy positioning, or using the user's exact position for station readings.
- Searching locations by place name.
- Any change to `/api/locations*`, the manual add form, refresh behaviour or map behaviour beyond the existing refit after adding.
- Changing how the nearest area is calculated (e.g. switching to great-circle distance).
- Caching any other data.gov.sg source.
- Frontend component tests that need a DOM library.

## Further Notes

- `AGENTS.md` makes changing the add-location flow ask-first; the user asked for this feature and approved this design in the grilling session.
- Without an API key, data.gov.sg allows 6 calls per 10 seconds and adding a location already makes 10, so adding still takes about 11 seconds. The cache only keeps the area lookup from adding to that.
- A location saved at an area's centre usually gets that area's name. In the rare case that area has no forecast at the time, the weather snapshot falls back to another area's name; the 409 rule above covers that.
- Sidebar note: the newest location is labelled "My Location · Home", so a location added by this button becomes "Home" unless another is added later. That is existing behaviour, unchanged.
- Work happens on branch `feat/use-my-location`, committed when everything in "Done means" passes, and not pushed until the user has seen it working.

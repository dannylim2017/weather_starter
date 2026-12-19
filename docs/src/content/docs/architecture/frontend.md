---
title: Frontend
description: The React store, the component tree, page-load refresh, "Use my location", the map and the theme system.
sidebar:
  order: 4
---

The frontend lives in `frontend/src`. It's a React 18 app built with Vite and styled with Tailwind utility classes. In development the backend serves it through Vite middleware; in production, from `frontend/dist`.

## Components

`App` wraps everything in `StoreProvider` (the state, below) and renders `Layout`, which has three parts:

```mermaid
flowchart LR
  Layout --> Sidebar
  Layout --> Hero
  Layout --> Theme["ThemeSelector"]
  Sidebar --> Form["AddLocationForm"]
  Sidebar --> Card["SidebarCard"]
  Hero --> Hourly["HourlyStrip"]
  Hero --> Days["TenDayForecast"]
  Hero --> MapCard
  Hero --> Tiles["TileGrid"]
  MapCard --> MapView
  MapCard --> Full["MapFullscreen"]
```

| Component         | Shows                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------- |
| `Sidebar`         | The search box, the add buttons and one `SidebarCard` per location                            |
| `AddLocationForm` | **Add Location** (the searchable area picker) and **Use my location**                         |
| `Hero`            | The weather view for the selected location, the error banner and **Refresh**                  |
| `HourlyStrip`     | The 24-hour forecast periods                                                                  |
| `TenDayForecast`  | The 4-day outlook, with temperature-range bars                                                |
| `MapCard`         | The map card; its expand button opens `MapFullscreen` (Esc closes it)                         |
| `MapView`         | The Leaflet map used by both                                                                  |
| `TileGrid`        | Eight tiles: condition, air quality, wind, UV, temperature, rainfall, humidity, forecast high |
| `ThemeSelector`   | The **Theme** menu, fixed top right                                                           |

Components read and change state only through `useStore()` (and `useSelectedLocation()`). None of them call the API directly.

## State

`state/store.tsx` holds all app state in one React context, `StoreProvider`.

| State          | Meaning                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------- |
| `locations`    | Saved locations, as `GET /api/locations` returns them (newest first)                          |
| `selectedId`   | The location shown in the weather view; falls back to the first location                      |
| `isAdding`     | The add-location form (area picker) is open                                                   |
| `areas`        | The forecast areas for the picker; `null` until loaded                                        |
| `areasError`   | Why the area list could not load, if it failed                                                |
| `isLoading`    | The first list load hasn't finished                                                           |
| `refreshingId` | The location being refreshed, if any                                                          |
| `isLocating`   | "Use my location" is running                                                                  |
| `error`        | Shown as a red banner in the weather view until dismissed                                     |
| `notice`       | A short neutral note, such as _Bishan is already in your list_; clears itself after 5 seconds |

Actions: `pickArea`, `loadAreas`, `addMyLocation`, `refresh`, `remove`, `select`, `setAdding` and `clearError`. After each change the store reloads the full list from the API rather than patching its copy, so the screen always shows what's in the database.

`api.ts` wraps `fetch` for `/api`. A failed call throws `ApiError` with the server's `detail` message and the HTTP `status`, so callers can tell a `409` from a `422`.

## Page load and stale refresh

```mermaid
sequenceDiagram
  participant S as StoreProvider
  participant A as Backend API

  S->>A: GET /api/locations
  A-->>S: locations, newest first
  Note over S: select the first location
  loop each location, one at a time
    alt observed_at missing or older than 1 hour
      S->>A: POST /api/locations/:id/refresh
      alt success
        A-->>S: updated location
        S->>A: GET /api/locations
      else failure
        A-->>S: 502
        Note over S: banner: Showing saved weather, it could not be updated
      end
    end
  end
```

- **Stale:** `weatherAge.ts` defines a reading as stale when `observed_at` is missing, unreadable, or more than an hour old (`STALE_AFTER_MS`). `observed_at` is NEA's own update time for the 2-hour forecast, which NEA publishes about every 30 minutes, so an hour leaves room for that.
- **One at a time:** each refresh makes 11 calls to data.gov.sg, so refreshing several locations in parallel would hit the rate limit.
- **Errors kept:** a later successful automatic refresh doesn't clear an earlier failure's banner.
- **React StrictMode:** a `cancelled` flag stops StrictMode's double effect run in development from refreshing everything twice.

## The area picker

The add form is a searchable list of forecast areas, written in the project as a WAI-ARIA combobox (an input with `role="combobox"` controlling a `listbox`), so no dependency was added and every theme styles it through the usual classes.

```mermaid
flowchart TB
  Open["Add Location"] --> Load["loadAreas()<br/>GET /api/areas, once per page session"]
  Load -->|failed| Retry["Error and 'Try again'"]
  Retry --> Load
  Load -->|ok| Search["Type to filter<br/>filterAreas()"]
  Search --> Choose["Choose an area"]
  Choose --> Confirm["'Add Tampines?'<br/>OK or Enter"]
  Confirm --> Pick{"pickOutcome()"}
  Pick -->|"area name already saved"| Sel["Select it, show<br/>'already in your list'"]
  Pick -->|add| Add["POST /api/locations<br/>with the area's centre"]
  Add -->|201| Done["Select the new location"]
  Add -->|409| Sel
```

- **Loading:** the list is fetched the first time the form opens and kept for the page session, so people who never add a location cost no call, and reopening is instant.
- **Search:** `filterAreas()` in `areaPicker.ts` is a case-insensitive substring match on the trimmed text, sorted alphabetically.
- **Saved areas:** `savedAreaNames()` and `pickOutcome()` match by **area name**, as "Use my location" does, so a hand-entered point inside Bishan counts as Bishan. A location with no area name matches nothing; adding its area again then hits the `409` path if the point is the same.
- **Confirmation:** choosing only fills the search box and shows **OK**, so a wrong click adds nothing.
- **Events:** adds from the picker log `source: 'picker'` and the area name; choosing a saved area logs `location_picker_existing`.

`areaPicker.ts` is pure, so it is unit-tested in `areaPicker.test.ts`. The keyboard and ARIA behaviour is checked in a browser only, because the project has no DOM test library.

## "Use my location"

`myLocation.ts` holds the flow as a plain function, `addMyLocation(deps)`. The browser and API calls are passed in, so every outcome is unit-tested without a browser. The store supplies the real `navigator.geolocation` and API functions.

```mermaid
flowchart TB
  Click["Use my location"] --> Pos["Read the browser position<br/>timeout 10 s, cached up to 5 min"]
  Pos -->|"denied, unavailable<br/>or timed out"| E1["Error banner"]
  Pos -->|ok| Near["POST /api/areas/nearest"]
  Near -->|"422"| E2["Banner: outside Singapore"]
  Near -->|ok| Saved{"Area name<br/>already saved?"}
  Saved -->|yes| Sel["Select it, show<br/>'already in your list'"]
  Saved -->|no| Add["POST /api/locations<br/>with the area's centre"]
  Add -->|"201"| Done["Select the new location"]
  Add -->|"409"| Sel
```

The messages are _Location access is blocked. Allow it for this site in your browser's site settings._, _Couldn't find your position. Try again._, _Finding your position took too long. Try again._ and _You appear to be outside Singapore_. They are in `MESSAGES` in `myLocation.ts`.

The saved point is the **area's centre**, not the user's position, so no exact position is stored, and the same area always maps to the same point. The position goes in a `POST` body so it never appears in URL logs. Geolocation needs a secure context (HTTPS or localhost); elsewhere the button is disabled with the tooltip _Location needs HTTPS or localhost_.

## Narrow screens

From 640 pixels (Tailwind's `sm`) up, the 22rem sidebar sits beside the weather and each scrolls on its own. Below that, `Layout` switches to a column: the sidebar goes on top at full width (its card list capped at 45% of the screen height), the weather follows, and the whole page scrolls. The Theme selector is `absolute` there instead of `fixed`, so it scrolls away rather than covering cards. High Contrast and Neo-Brutalist draw their own sidebar border, so each has a below-`sm` rule for the bottom border.

## Map

`MapView.tsx` uses Leaflet through react-leaflet, with OpenStreetMap tiles.

- **Pins:** each location is a CSS-drawn pin, because Vite breaks Leaflet's default marker images. A permanent label above it shows a weather icon and the temperature, and selecting the pin or label selects the location.
- **Fit:** the map fits itself to all pins (Singapore's centre when there are none). It refits when locations are added or removed, or when its container resizes, unless the user has dragged the map.
- **Card mode** (`MapCard`): not interactive, so the page still scrolls over it.
- **Fullscreen** (`MapFullscreen`): an interactive overlay rendered in a portal. It locks page scroll, focuses its close button, closes on Esc, and hands focus back to the expand button.

## Themes

A theme is a `data-theme` attribute on `<html>`. `useTheme()` in `theme.ts` sets it and stores the choice in `localStorage` under `weather-theme`. The default, `apple`, is the original look.

```mermaid
flowchart TB
  Select["ThemeSelector"] --> Hook["useTheme()"]
  Hook --> Attr["html data-theme='storm-front'"]
  Hook --> LS[("localStorage<br/>weather-theme")]
  Attr --> CSS["themes/storm-front.css<br/>restyles existing classes"]
  CSS --> UI["Components<br/>(unchanged)"]
```

Themes **don't change components**. Each `themes/<id>.css` file is scoped under `[data-theme='<id>']` and restyles the Tailwind classes the components already use, with attribute selectors such as `[class*='bg-white/[']` and `[class*='text-white']`. The page background is the `--app-background` CSS variable, and map tiles are recoloured with a CSS `filter` on `.leaflet-tile-pane`.

:::caution
Renaming or changing a component's `text-white*`, `bg-white/*`, `border-white/*`, `bg-black/*` or `uppercase` classes can silently break every theme. Check all themes after such a change.
:::

To add a theme:

1. Create `frontend/src/themes/<id>.css`, scoping everything under `[data-theme='<id>']`.
2. Import it in `main.tsx`.
3. Add `{ id, label }` to `THEMES` in `theme.ts`.
4. Add any new fonts to the Google Fonts link in `frontend/index.html`.

**Adaptive Weather** also sets `data-sky` on `<html>`. `adaptiveSky.ts` picks it from the selected location's condition and the time in Singapore, and checks again every minute:

| Condition text                       | `data-sky`  |
| ------------------------------------ | ----------- |
| contains "thunder"                   | `storm`     |
| shower, rain or drizzle              | `rain`      |
| night (19:00 to 06:59, or "(Night)") | `night`     |
| fair, sunny or clear                 | `day-fair`  |
| anything else                        | `day-cloud` |

The checks run in that order, so a thundery night is `storm`. The hook only reads data and never changes it.

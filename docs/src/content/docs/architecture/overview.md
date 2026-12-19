---
title: Architecture overview
description: How the browser, the Node server, SQLite and data.gov.sg fit together.
sidebar:
  order: 1
---

Weather Starter is a single Node process. Express answers `/api/*` and `/health`, and in development Vite middleware in the same process serves the React app. The frontend calls the API with relative `/api` paths, so there's no second port and no CORS.

## System architecture

In development, `npm run dev` runs `scripts/dev.mjs`, which starts `tsx watch backend/src/server.ts` under Portless. Portless gives the app the name `weather-starter.localhost` on port 1355 and forwards requests to the port the server listens on.

```mermaid
flowchart TB
  Browser["Browser<br/>weather-starter.localhost:1355"]
  Portless["Portless proxy<br/>port 1355"]
  OSM["OpenStreetMap<br/>map tiles"]
  DB[("SQLite<br/>backend/weather.db")]
  Gov["data.gov.sg<br/>api-open.data.gov.sg<br/>api.data.gov.sg"]

  subgraph Node["Node process: backend/src/server.ts"]
    API["Express<br/>/api/* and /health"]
    Vite["Vite middleware<br/>React app, HMR"]
  end

  Browser --> Portless
  Browser -->|"tiles"| OSM
  Portless --> API
  Portless --> Vite
  API -->|"Drizzle ORM"| DB
  API -->|"HTTPS, one call<br/>at a time"| Gov
```

The browser talks to only two places: the app itself, and OpenStreetMap for map tiles. All weather data goes through the backend.

### Production

`npm run build` then `npm run start` runs the compiled server with `NODE_ENV=production`. There is no Vite and no Portless: Express serves the built files from `frontend/dist`.

```mermaid
flowchart TB
  Browser["Browser"] -->|"http://127.0.0.1:3000"| Express
  subgraph Node["Node process: backend/dist/server.js"]
    Express["Express<br/>/api/* and /health"]
    Static["express.static<br/>frontend/dist"]
  end
  Express --- Static
  Express --> DB[("SQLite")]
  Express --> Gov["data.gov.sg"]
```

## Modules

```mermaid
flowchart TB
  subgraph Frontend["frontend/src (runs in the browser)"]
    main["main.tsx"] --> App["App.tsx"]
    App --> Store["state/store.tsx<br/>StoreProvider"]
    App --> Layout["components/Layout.tsx"]
    Layout --> Sidebar["Sidebar, AddLocationForm,<br/>SidebarCard"]
    Layout --> Hero["Hero, tiles, forecasts,<br/>MapCard"]
    Layout --> ThemeSel["ThemeSelector"]
    Sidebar -.->|useStore| Store
    Hero -.->|useStore| Store
    Store --> MyLoc["myLocation.ts,<br/>areaPicker.ts"]
    Store --> Api["api.ts"]
  end

  subgraph Backend["backend/src (runs in Node)"]
    Server["server.ts<br/>createApp()"]
    LocRoutes["routes/locations.ts"]
    AreaRoutes["routes/areas.ts<br/>area cache"]
    Db["db.ts"]
    Schema["schema.ts"]
    Weather["weather.ts<br/>SingaporeWeatherClient"]
    Logger["logger.ts"]
    Server --> LocRoutes
    Server --> AreaRoutes
    Server --> Logger
    LocRoutes --> Db
    LocRoutes --> Weather
    AreaRoutes --> Weather
    Db --> Schema
  end

  Api -->|"fetch /api/*"| Server
```

- [Backend](/architecture/backend/) covers the server, the routes and the database.
- [Weather data](/architecture/weather-data/) covers how the backend calls data.gov.sg and turns the responses into one snapshot.
- [Frontend](/architecture/frontend/) covers the store, the components, "Use my location" and themes.

## The snapshot pattern

The app never calls data.gov.sg when you just view a location. Each location row stores its latest **weather snapshot**: condition, readings, air quality and forecasts. Weather is fetched only:

1. right after a location is created,
2. when a location is refreshed by hand,
3. when the page loads and a location's reading is more than an hour old.

```mermaid
flowchart LR
  Create["Create location"] --> Fetch
  Manual["Refresh button"] --> Fetch
  Stale["Page load:<br/>reading older than 1 hour"] --> Fetch
  Fetch["Backend fetches from<br/>data.gov.sg"] --> Save[("Snapshot saved<br/>in SQLite")]
  View["Viewing and listing<br/>locations"] --> Read["Read from SQLite only"]
  Save -.-> Read
```

This keeps page loads fast and stays within data.gov.sg's rate limit, which allows only 6 calls per 10 seconds without an API key.

## Tech stack

| Layer         | Tools                                                          |
| ------------- | -------------------------------------------------------------- |
| Backend       | Node.js, TypeScript, Express 4, pino logging                   |
| Storage       | SQLite through Node's built-in `node:sqlite`, with Drizzle ORM |
| Frontend      | React 18, Vite, Tailwind CSS, Leaflet and react-leaflet        |
| External data | data.gov.sg real-time weather APIs, no key needed              |
| Dev tooling   | Portless, tsx, Vitest, supertest, ESLint, Prettier, Husky      |
| Docs          | Astro Starlight with astro-mermaid                             |

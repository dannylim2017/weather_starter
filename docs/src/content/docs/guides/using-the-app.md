---
title: Using the app
description: Add Singapore locations, read their weather, refresh it, and use the map and themes.
sidebar:
  order: 2
---

The screen has two parts: a **sidebar** with your saved locations, and the **weather view** for the location you selected. A **Theme** menu sits in the top-right corner.

## Add a location

There are two ways to add a location, both at the top of the sidebar.

### By coordinates

1. Select **Add Location**.
2. Enter a latitude and a longitude, for example `1.3508` and `103.8390`.
3. Select **Add**.

The point must be inside Singapore: latitude 1.1 to 1.5, longitude 103.6 to 104.1. Anything outside is refused with a message. You can't add the same coordinates twice.

The new location is saved and its weather is fetched straight away, which can take a few seconds. If the weather can't be fetched, the location is still saved and a banner says _Location added, but weather could not load_. Refresh it later.

### With your current position

Select **Use my location** and allow location access when the browser asks. The app then:

1. reads your position once (normal accuracy, up to 10 seconds, a cached position up to 5 minutes old is fine),
2. finds the nearest of data.gov.sg's 2-hour forecast areas, such as _Bishan_,
3. saves that area's **centre point**, not your exact position.

If that area is already in your list, the app selects it and shows _&lt;area&gt; is already in your list_ for a few seconds instead of adding it again. Other outcomes show a message: outside Singapore, location access blocked, no position found, or timed out.

:::note
Browsers only allow location access on HTTPS or on `localhost`, so the button is disabled elsewhere. `weather-starter.localhost` counts as localhost.
:::

## Read the weather

Select a card in the sidebar to show its weather. From top to bottom, the weather view has:

- **Header:** the forecast area's name, the current temperature, the 2-hour condition (for example _Partly Cloudy (Day)_), today's high and low, and when NEA last updated the forecast.
- **24-hour regional forecast:** the forecast periods for your region of Singapore (north, south, east, west or central).
- **Day forecast:** the 4-day outlook, with a bar showing each day's temperature range.
- **Map:** your saved locations. Use the expand button for a full-screen, interactive map; press Esc to close it.
- **Tiles:** condition, air quality (24-hour PSI and 1-hour PM2.5 for your region), wind (speed in km/h and direction), UV index, temperature, rainfall, humidity and the forecast high.

A value shows as `--` when data.gov.sg didn't return it. Temperature, humidity, rainfall and wind come from the nearest weather station that reported a value. UV is a single island-wide reading.

The first card in the sidebar, the most recently added location, is marked **Home**.

## Refresh

Weather isn't fetched on every page load. Each location keeps its last snapshot.

- **Automatically:** when the page loads, every location whose reading is missing or more than an hour old is refreshed, one at a time. If one fails, its saved weather stays and a banner says _Showing saved weather; it could not be updated_.
- **By hand:** select **Refresh** at the bottom of the weather view.

## Search and delete

- The **Search** box filters the cards by area name or condition text.
- The **×** on a card deletes that location after you confirm.

## Map

Each saved location is a pin labelled with a weather icon and its temperature. The selected location's pin is highlighted. Select a pin or its label to select that location. The map fits itself to show every pin.

## Themes

Pick a theme from the **Theme** menu in the top-right corner. Your choice is saved in the browser. There are 19 themes; **Apple** is the default.

**Adaptive Weather** changes with the selected location's condition and the time in Singapore: fair day, cloudy day, rain, storm or night. See [Frontend](/architecture/frontend/#themes) for how themes work.

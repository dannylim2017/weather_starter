# Spec: Singapore area picker

Status: done (2026-12-19, branch `feat/area-picker`; see `docs/STATUS.md` and `plans/area-picker.md`)

Source: `/grill-me` session on 2026-12-19 (14 decisions, all accepted as recommended), then `/to-spec`. README Feature Task 3. Test seams agreed in the grilling session (question 12).

## Problem Statement

Adding a location by hand means typing a latitude and a longitude. Most people don't know the coordinates of the place they care about, so they have to look them up elsewhere, copy two numbers across and hope they got them right, and the app then shows whichever forecast area happens to be nearest. "Use my location" helps only for where the user is right now; there is still no way to say "add Tampines" when the user is somewhere else. The app already knows the names and centre points of all of Singapore's forecast areas, but the user can't choose from them.

## Solution

The "Add Location" form no longer asks for coordinates. Instead it shows a searchable list of Singapore's forecast areas (the roughly 47 areas the 2-hour forecast covers). The user types part of a name, such as "tamp", and picks "Tampines" with the mouse or the keyboard; the area is added straight away, selected, and shown with its weather, just as a manual add did before. The saved point is the area's centre, the same as for "Use my location", so every location stands for a named area. Areas that are already in the user's list are marked "Saved", and picking one selects the existing location with a short note instead of adding a copy. The list loads the first time the form opens and stays for the rest of the session; if it can't load, the form says why and offers "Try again".

## User Stories

1. As a user, I want to pick a Singapore area by name when adding a location, so that I don't have to know or look up its coordinates.
2. As a user, I want to type part of an area's name to narrow the list, so that I can find "Tampines" quickly among about 47 areas.
3. As a user, I want the search to ignore upper and lower case, so that "tamp", "Tamp" and "TAMP" all find Tampines.
4. As a user, I want the search to match anywhere in the name, so that typing "west" finds "Jurong West".
5. As a user, I want the areas listed in alphabetical order, so that I can scan the list easily.
6. As a user, I want the full list shown when I open the form without typing, so that I can browse the areas.
7. As a user, I want the search box focused as soon as the form opens, so that I can start typing straight away.
8. As a user, I want picking an area to add it immediately, so that adding takes one step, like "Use my location".
9. As a keyboard user, I want the arrow keys to move through the list and Enter to pick the highlighted area, so that I can add an area without a mouse.
10. As a keyboard user, I want Escape to clear what I typed, and a second Escape (or Escape on an empty box) to close the form, so that I can back out without a mouse.
11. As a screen-reader user, I want the search box and list announced as a combobox with options, the highlighted option announced, and the "Saved" mark read out, so that I can use the picker without seeing it.
12. As a user, I want to see "Adding Tampines…" and have the search box disabled while an area is being added, so that I know it is working and don't add it twice.
13. As a user, I want the new location selected after it is added, so that I immediately see its weather.
14. As a user, I want the form to close after the area is added, so that the sidebar returns to normal.
15. As a user, I want the new location to show the area's name (e.g. "Tampines") in the sidebar, the hero and the map, so that I recognise it.
16. As a user, I want the map to fit the new location the same way it does after any other add, so that behaviour is consistent.
17. As a user, I want "Location added, but weather could not load" to appear if the weather fetch fails after adding, so that the experience matches the other ways of adding.
18. As a user, I want areas already in my list marked "Saved", so that I can see at a glance which ones I have.
19. As a user, I want picking a "Saved" area to select the existing location and show "Tampines is already in your list", so that I jump to it instead of getting a duplicate.
20. As a user, I want that note to clear itself after a few seconds or on my next action, so that it doesn't linger.
21. As a user who earlier typed a point inside Bishan by hand, I want Bishan marked "Saved" in the picker, so that areas are matched by name, not by exact coordinates.
22. As a user, I want "No areas match 'xyz'" shown when my search finds nothing, so that I know to change what I typed.
23. As a user, I want the list to scroll after about 6 to 8 rows, so that the form doesn't push the rest of the sidebar off the screen.
24. As a user, I want "Loading areas…" shown while the list loads, so that I know why I can't type yet.
25. As a user, I want a clear error and a "Try again" button if the area list can't load, so that I can retry without reloading the page.
26. As a user, I want "Cancel" and "Use my location" to keep working when the area list fails to load, so that one failure doesn't block everything.
27. As a user who opens the form a second time, I want the list to appear instantly, so that I don't wait for it again.
28. As a user who never opens the form, I want no extra data.gov.sg calls made for the area list, so that the app's rate limit is spent only on weather.
29. As a user, I want the picker to look at home in whichever of the 19 themes I chose, so that it doesn't look out of place.
30. As a user with locations saved before this change, I want them left exactly as they are, so that nothing I already have moves or disappears.
31. As a privacy-conscious user, I want only the area's centre point saved, so that no exact position is stored.
32. As a developer, I want the area list to come from the backend's existing 24-hour area cache, so that the picker and "Use my location" share one list and one upstream call.
33. As a developer, I want the locations API to stay exactly as it is, so that nothing else relying on it changes.
34. As a developer, I want the search, the "Saved" marking and the pick decision in plain functions, so that they can be tested without a browser or a DOM library.
35. As a developer, I want the activity log to record that an add came from the picker and which area was picked, so that the app log shows how locations are added.

## Implementation Decisions

- **Coordinate entry is removed.** The area picker fully replaces the latitude and longitude inputs in the add-location form. There is no "enter coordinates instead" fallback. The form's heading becomes "New area"; the input is labelled "Area" with the placeholder "Search areas…". The "Add" submit button and its submitting state go away (picking adds); "Cancel" stays. The "Add Location" and "Use my location" buttons that open the form are unchanged.
- **Saved point:** the picked area's centre point (`label_location` from the 2-hour forecast's area metadata), saved through the existing create-location API unchanged, so validation, duplicate detection, weather fetch, `weather_error`, auto-selection and the map refit all behave as before. This follows `docs/DECISIONS.md` #12.
- **New endpoint: `GET /api/areas`.** Returns the forecast areas as a JSON array of `{ name, latitude, longitude }` (latitude and longitude are the area's centre). It is served from the same in-memory area cache that `POST /api/areas/nearest` uses, so the two routes share one list and one upstream call: 24 hours fresh, then a refetch, and the old list kept if the refetch fails. 502 with the provider's message (`detail`) only when no list has ever loaded. No query parameters; GET is fine here because nothing private is sent. The order of the response is not part of the contract; the frontend sorts. `/api/locations*` is not changed.
- **Frontend area list in the store:** the store gains the area list, its loading and error state, and an action to load it. The list is fetched the first time the add form opens and kept for the page session; reopening the form doesn't fetch again. A failed load can be retried from the form, and a retry after a failure fetches again.
- **Pure picker module (new):** plain functions with no React or DOM, used by the component and the store:
  - **filter:** given the area list and the search text, return the matching areas, case-insensitive substring match on the name, sorted alphabetically; empty search text returns every area.
  - **saved marking:** given the area list and the saved locations, tell which areas are already saved. An area is saved when a saved location's area name equals the area's name (the same rule as "Use my location").
  - **pick outcome:** given the picked area and the saved locations, return either "add this area" or "already saved" with the existing location.
- **Picking an area:**
  - **Not saved:** add the area's centre through the existing create action, which closes the form and selects the new location. While it runs, the search box is disabled and shows "Adding <name>…".
  - **Already saved:** select the existing location, close the form, and show the neutral note "<name> is already in your list", using the existing notice (cleared after 5 seconds or on the next action), the same wording as "Use my location".
  - **409 from adding:** counts as "already saved" (the location at the same coordinates is selected and the note shown), as `docs/DECISIONS.md` #12 already does for "Use my location". This covers a location at the exact centre whose area name is empty.
  - **Any other error:** shown in the form's existing red error box; the form stays open.
- **Combobox control:** a custom combobox following the WAI-ARIA combobox pattern (a text input with `role="combobox"`, `aria-expanded`, `aria-controls` and `aria-activedescendant`, and a `listbox` of `option`s), written in the project with no new dependency.
  - The list is shown whenever the form is open and the areas have loaded; typing filters it.
  - Up and Down move the highlight (the first match is highlighted after each change of the search text); Enter picks the highlighted area; clicking an option picks it.
  - Escape clears the search text if there is any; otherwise it cancels the form, like "Cancel".
  - A "Saved" tag sits on the right of saved areas and is part of the option's accessible name.
  - No matches: a single non-selectable row "No areas match '<text>'".
  - The list has a maximum height of about 6 to 8 rows and scrolls; the highlighted option is scrolled into view.
- **Theming:** the combobox, its options, the highlight and the "Saved" tag use only class patterns the themes already restyle (`text-white*`, `bg-white/*`, `border-white/*`, and the existing muted-text and error classes), so all 19 themes style it with no CSS changes or only small ones. Any theme CSS change follows the rules in `AGENTS.md` (Themes).
- **States in the form:**
  - **Loading:** the search box is disabled with the placeholder "Loading areas…".
  - **Load failed:** the provider's message in the existing red error box with a "Try again" button; "Cancel" still works, and "Use my location" is not affected.
- **Activity events:** picking a new area goes through the existing create action, so `location_create_submitted`, `location_created` and `location_create_failed` still fire; they gain `source: 'picker'` and `area: '<name>'`. The coordinates they already carry are the area's centre, which is not private. Picking a saved area logs a new `location_picker_existing` event with the area name. Events go through the existing frontend log endpoint.
- **Existing data:** no migration. Locations added earlier by typing coordinates keep their saved points and count as "Saved" when their area name matches. A location whose area name is empty (its forecast never loaded) can't be matched by name, so picking that area adds a separate entry at the centre, unless the coordinates are identical (then the 409 rule applies). A later refresh fills in the name.
- **Docs, after building:** a `docs/DECISIONS.md` entry #14 ("The area picker replaces coordinate entry; the list comes from `GET /api/areas` and the shared area cache"), README Feature Task 3 marked done in the same way as Task 2 and the new endpoint documented in the API section, and `docs/STATUS.md` updated.

## Testing Decisions

- **What makes a good test here:** it checks what a caller can observe (the HTTP status and body, the value a pure function returns, what the user sees in the browser), not how it is computed internally. No tests reach into private helpers or component internals.
- **Seam 1, backend HTTP API (existing seam):** supertest against the full Express app with an injected fake weather client and clock, exactly like the existing API tests (temp SQLite database, fake client, `resetStore` before each test). Covers:
  - `GET /api/areas` returns 200 with the fake client's areas as `{ name, latitude, longitude }`
  - the list is shared with `POST /api/areas/nearest`: one upstream call serves both routes
  - a second request inside 24 hours makes no client call; after 24 hours (fake clock) the list is fetched again; an expired list is still served when the refetch fails
  - 502 with the provider's message when the fake client fails and nothing is cached; 500 for an unexpected error
  - the locations API is unchanged (the existing suite keeps passing)
- **Seam 2, frontend pure picker module (new seam):** plain Vitest tests in the node environment, like the existing frontend tests (`weatherAge`, `myLocation`, `adaptiveSky`). Covers:
  - filtering: case-insensitive, substring anywhere in the name, alphabetical order, empty search returns all, no match returns an empty list
  - "Saved" marking by area name, including a hand-entered location with a matching name and a location with an empty area name
  - pick outcome: "add" for an unsaved area, "already saved" with the right existing location for a saved one
- **End-to-end check (not in `npm test`):** `agent-browser` against the `direct` launch config with a scratch database (not `backend/weather.db`): search and filtering, arrow keys, Enter and Escape, pick-to-add (name, selection, map), picking a saved area (selection and the note), "No areas match", and the load-failure state with "Try again". Themes: Apple, Paper Almanac, Storm Front and High Contrast, with screenshots.
- **No new dependencies:** no jsdom or testing-library (adding dependencies is ask-first in `AGENTS.md`), so the component itself is checked in the browser, not in unit tests.
- **Done means:** `npm test` passes, `npm run lint` is clean, `npx tsc --noEmit -p frontend` is clean, the browser check passes, and `docs/STATUS.md` is updated.

## Out of Scope

- Keeping any way to enter latitude and longitude by hand.
- Searching by street, postcode or landmark, or any geocoding; only the forecast area names are searchable.
- Fuzzy matching, typo tolerance, or matching only at word starts.
- Changing how the nearest area is calculated, or what "Use my location" does.
- Migrating or renaming existing saved locations.
- Changes to `/api/locations*`, refresh behaviour or map behaviour beyond the existing refit after adding.
- Choosing areas from the map.
- Caching the area list in the browser across page loads (for example in `localStorage`).
- Frontend component tests that need a DOM library.

## Further Notes

- `AGENTS.md` makes changing the add-location flow ask-first; the user asked for this feature and approved this design in the grilling session on 2026-12-19.
- Without an API key, data.gov.sg allows 6 calls per 10 seconds and adding a location makes 10, so adding still takes about 11 seconds. Loading the area list is one more call, made only once per backend cache period, and it is shared with "Use my location".
- The 2-hour forecast lists about 47 areas; the exact count comes from data.gov.sg and is not hard-coded.
- The 409-as-already-saved rule in Implementation Decisions was not a separate grilling question; it carries over `docs/DECISIONS.md` #12 so that the picker and "Use my location" treat duplicates the same way.
- Work happens on branch `feat/area-picker`, committed when everything in "Done means" passes, and not pushed until the user has seen it working.

## Comments

- 2026-12-19, after the user tried the finished picker: **picking no longer adds straight away** (this replaces the "Picking an area" decision and user stories 8 and 12). Choosing an area (click, or Enter on the highlight) closes the list, puts the area's name in the search box (selected, so typing starts a new search) and shows "Add <name>?" (or "<name> is already in your list. OK opens it." for a saved area) with an OK button next to Cancel. OK, or Enter in the search box, confirms; then the add (or selecting the saved location) runs as before, with "Adding <name>…" and OK disabled meanwhile. Up/Down or Escape after a choice go back to the full list with the chosen area highlighted; typing replaces the choice. Recorded in `docs/DECISIONS.md` #13.

# Plan: Singapore area picker

> Source PRD: [`.scratch/area-picker/spec.md`](../.scratch/area-picker/spec.md) (README Feature Task 3; `/grill-me` + `/to-spec`, 2026-12-19). Story numbers below refer to that spec's User Stories.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**:
  - New `GET /api/areas` → `200` with a JSON array of `{ name, latitude, longitude }` (the area's centre, `label_location` from the 2-hour forecast's area metadata). `502` with `{ detail }` (the provider's message) only when no list has ever loaded; unexpected errors go to the normal `500` handler. No query parameters; response order is not part of the contract.
  - `POST /api/areas/nearest` is unchanged and shares the same area cache.
  - `/api/locations*` is unchanged. Picking an area saves it through the existing `POST /api/locations` with the area's centre as `{ latitude, longitude }`.
- **Schema**: no change and no migration. Locations keep `latitude`, `longitude` and the snapshot's `area` name; the unique index on `(latitude, longitude)` still produces the 409.
- **Key models**:
  - `ForecastArea` `{ name, latitude, longitude }` from the backend's weather client, served as-is.
  - The area cache: in memory on the backend, 24 hours fresh, refetch after that, the old list kept if the refetch fails, injectable clock.
  - Frontend: the store holds the area list with its loading and error state, loaded on the first open of the add form and kept for the page session.
- **Matching rules**: an area is "saved" when a saved location's area name equals the area's name (`docs/DECISIONS.md` #12). A 409 from adding also counts as already saved. Search is a case-insensitive substring of the name, sorted alphabetically.
- **UI boundary**: a custom WAI-ARIA combobox, no new dependency, styled only with class patterns the themes already restyle (`text-white*`, `bg-white/*`, `border-white/*`, the existing muted-text and error classes).
- **Test seams**: the backend HTTP API (supertest, fake weather client and clock, temp SQLite db), a pure frontend picker module (Vitest in node), and an `agent-browser` check on the `direct` launch config (http://localhost:3000) with a scratch database, never `backend/weather.db`.
- **Branch**: `feat/area-picker`, committed once every phase's checks pass; not pushed until the user has seen it working.

---

## Phase 1: Pick an area from a plain list

**User stories**: 1, 6, 8, 13, 14, 15, 16, 17, 31, 32, 33

### What to build

The thinnest end-to-end path. The backend serves the forecast area list at `GET /api/areas` from the same cache `/api/areas/nearest` uses. Opening "Add Location" shows the form headed "New area" with the full, unfiltered list of areas in place of the latitude and longitude inputs (the "Add" button goes; "Cancel" stays). Clicking an area adds its centre point through the existing create flow: the form closes, the new location is selected and named after the area, the map refits, and the "weather could not load" message appears if that happens, exactly as before.

**Status:** done 2026-12-19 on `feat/area-picker` (`f806276`).

### Acceptance criteria

- [x] `GET /api/areas` returns 200 with the fake client's areas as `{ name, latitude, longitude }` (supertest).
- [x] One upstream call serves both `GET /api/areas` and `POST /api/areas/nearest`; a second request inside 24 hours makes no client call; after 24 hours (fake clock) the list is fetched again; an expired list is still served when the refetch fails.
- [x] `502` with the provider's message when the client fails and nothing is cached; `500` for an unexpected error.
- [x] The form has no latitude or longitude inputs; it lists the areas and clicking one adds the area's centre, selects it and shows its name in the sidebar, hero and map.
- [x] The existing locations API tests still pass unchanged.
- [x] Checked in the browser (Apple theme).

---

## Phase 2: Search the list

**User stories**: 2, 3, 4, 5, 6, 7, 22, 23

### What to build

Turn the list into a searchable one. The form's input is labelled "Area" with the placeholder "Search areas…" and gets focus when the form opens. Typing filters the areas by a case-insensitive substring of the name, always in alphabetical order; an empty box shows every area. When nothing matches, a single non-selectable row reads "No areas match '<text>'". The list has a maximum height of about 6 to 8 rows and scrolls. The filtering lives in the new pure picker module.

**Status:** done 2026-12-19 on `feat/area-picker`. Also done early from Phase 5: the search box is disabled with the placeholder "Loading areas…" until the list arrives.

### Acceptance criteria

- [x] Unit tests (node): case-insensitive match, match anywhere in the name ("west" finds Jurong West), alphabetical order, empty text returns all, no match returns an empty list.
- [x] In the browser: the input is focused on open, typing "tamp" leaves Tampines, nonsense text shows the "No areas match" row, and the list scrolls instead of growing.

---

## Phase 3: Saved areas

**User stories**: 18, 19, 20, 21, 30

### What to build

Areas already in the user's list carry a "Saved" tag on the right. Picking a saved area adds nothing: it selects the existing location, closes the form and shows "<name> is already in your list" in the existing notice (cleared after 5 seconds or on the next action), the same wording as "Use my location". If adding an unsaved-looking area returns 409 (a location already sits at that exact centre, for example one whose area name is empty), it is treated the same way. Existing saved locations are not touched; hand-entered locations count as saved when their area name matches. The marking and the pick decision live in the pure picker module.

**Status:** done 2026-12-19 on `feat/area-picker`.

### Acceptance criteria

- [x] Unit tests (node): an area is marked saved when a saved location's area name matches, including a hand-entered location with that name; a location with an empty area name marks nothing; the pick outcome is "add" for an unsaved area and "already saved" with the right existing location for a saved one.
- [x] In the browser: a saved area shows "Saved"; picking it selects the existing location and shows the note, which clears itself; no duplicate appears.
- [x] A 409 from adding selects the location at those coordinates and shows the note instead of an error.

---

## Phase 4: Keyboard and screen reader

**User stories**: 9, 10, 11, 12

### What to build

Make the control a proper WAI-ARIA combobox. The input has the combobox role and points at the listbox and the highlighted option; options are listbox options whose accessible name includes "Saved" where it applies. Up and Down move the highlight (the first match is highlighted after each change of the text) and keep it scrolled into view; Enter picks the highlighted area. Escape clears the text if there is any, otherwise cancels the form like "Cancel". While an area is being added, the input is disabled and shows "Adding <name>…", so it can't be picked twice.

**Status:** done 2026-12-19 on `feat/area-picker`. Also: closing the form returns focus to "Add Location", and sidebar cards no longer shrink when the open form is tall (`shrink-0` on `SidebarCard`).

### Acceptance criteria

- [x] In the browser, without the mouse: open the form, type, move with the arrow keys, add with Enter; Escape clears, a second Escape closes the form.
- [x] The accessibility snapshot shows a combobox, a listbox with options, the active option, and "Saved" in a saved option's name.
- [x] "Adding <name>…" is shown and the input is disabled while the add runs; a second Enter during that time adds nothing.

---

## Phase 5: Loading and failure

**User stories**: 24, 25, 26, 27, 28

### What to build

The area list is fetched the first time the form opens and kept in the store for the page session, so reopening the form is instant and users who never open it cause no extra data.gov.sg call. While the list loads, the input is disabled with the placeholder "Loading areas…". If the load fails, the provider's message appears in the form's existing red error box with a "Try again" button that fetches again; "Cancel" still closes the form, and "Use my location" keeps working.

**Status:** done 2026-12-19 on `feat/area-picker` ("Loading areas…" itself went in with Phase 2). Also: a network failure shows "Could not load the area list" instead of the browser's "Failed to fetch", the placeholder reads "Area list unavailable" after a failure, and "Try again" gets focus.

### Acceptance criteria

- [x] No request to `GET /api/areas` is made until the form is first opened; reopening the form makes no further request.
- [x] "Loading areas…" shows while the request is pending.
- [x] With the area request failing (502), the error and "Try again" show; "Try again" fetches again and, once it succeeds, the list appears; "Cancel" and "Use my location" still work.

---

## Phase 6: Events, themes and docs

**User stories**: 29, 34, 35

### What to build

Finish the feature. The existing `location_create_submitted`, `location_created` and `location_create_failed` events gain `source: 'picker'` and `area: '<name>'` when the add comes from the picker, and picking a saved area logs a new `location_picker_existing` event with the area name. Run the full browser check across themes and fix any styling gaps with small, scoped theme CSS changes that follow the rules in `AGENTS.md` (Themes). Then record the work: `docs/DECISIONS.md` #13 (the area picker replaces coordinate entry; the list comes from `GET /api/areas` and the shared area cache), README Feature Task 3 marked done as Task 2 is and `GET /api/areas` documented in the API section, the spec's `Status:` set to done, and `docs/STATUS.md` updated.

**Status:** done 2026-12-19 on `feat/area-picker`. The theme check also found that 7 themes drew typed input text as faint as the placeholder (an old clash, see `docs/STATUS.md`), fixed with one scoped rule per theme.

### Acceptance criteria

- [x] Picking a new area logs the create events with `source` and `area`; picking a saved area logs `location_picker_existing` with the area name.
- [x] Screenshots in Apple, Paper Almanac, Storm Front and High Contrast: the list, the highlight, the "Saved" tag, "No areas match" and the load-failure state all read correctly.
- [x] `npm test` passes, `npm run lint` is clean, `npx tsc --noEmit -p frontend` is clean.
- [x] `docs/DECISIONS.md`, README, the spec's status and `docs/STATUS.md` are updated.

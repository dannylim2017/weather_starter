import type { Coordinates, CreateLocationPayload, Location, NearestArea } from './types';

/**
 * "Use my location": find the user's position, map it to the nearest Singapore forecast area and
 * add that area's centre point as a location. Everything it needs is passed in, so it can be
 * tested without a browser; the store wires in the real geolocation and API calls.
 */

/** Standard accuracy (area-level is enough), give up after 10 s, accept a position up to 5 min old. */
export const GEOLOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 10_000,
  maximumAge: 5 * 60 * 1000,
};

export const MESSAGES = {
  outsideSingapore: 'You appear to be outside Singapore',
  permissionDenied:
    "Location access is blocked. Allow it for this site in your browser's site settings.",
  noPosition: "Couldn't find your position. Try again.",
  timedOut: 'Finding your position took too long. Try again.',
  insecure: 'Location needs HTTPS or localhost',
} as const;

export const alreadySavedMessage = (areaName: string) => `${areaName} is already in your list`;

export type MyLocationOutcome =
  | { kind: 'added'; location: Location; area: NearestArea }
  /** `location` is null when the add returned 409 and the list is stale: find it by `area`'s point. */
  | { kind: 'already_saved'; location: Location | null; area: NearestArea; message: string }
  | { kind: 'outside_singapore'; message: string }
  | { kind: 'permission_denied'; message: string }
  | { kind: 'no_position'; message: string }
  | { kind: 'timed_out'; message: string }
  | { kind: 'error'; message: string };

export interface MyLocationDeps {
  getPosition: (options: PositionOptions) => Promise<Coordinates>;
  findNearestArea: (position: Coordinates) => Promise<NearestArea>;
  savedLocations: Location[];
  addLocation: (payload: CreateLocationPayload) => Promise<Location>;
}

// The browser's GeolocationPositionError codes.
const PERMISSION_DENIED = 1;
const POSITION_UNAVAILABLE = 2;
const TIMEOUT = 3;

export async function addMyLocation(deps: MyLocationDeps): Promise<MyLocationOutcome> {
  let position: Coordinates;
  try {
    position = await deps.getPosition(GEOLOCATION_OPTIONS);
  } catch (err) {
    switch (geolocationErrorCode(err)) {
      case PERMISSION_DENIED:
        return { kind: 'permission_denied', message: MESSAGES.permissionDenied };
      case POSITION_UNAVAILABLE:
        return { kind: 'no_position', message: MESSAGES.noPosition };
      case TIMEOUT:
        return { kind: 'timed_out', message: MESSAGES.timedOut };
      default:
        return { kind: 'error', message: errorMessage(err) };
    }
  }

  let area: NearestArea;
  try {
    area = await deps.findNearestArea(position);
  } catch (err) {
    if (httpStatus(err) === 422 && errorMessage(err) === MESSAGES.outsideSingapore) {
      return { kind: 'outside_singapore', message: MESSAGES.outsideSingapore };
    }
    return { kind: 'error', message: errorMessage(err) };
  }

  // Matched by area name, not coordinates, so a point typed in by hand in the same area counts.
  const existing = deps.savedLocations.find((location) => location.weather.area === area.name);
  if (existing) {
    return {
      kind: 'already_saved',
      location: existing,
      area,
      message: alreadySavedMessage(area.name),
    };
  }

  try {
    const location = await deps.addLocation({
      latitude: area.latitude,
      longitude: area.longitude,
    });
    return { kind: 'added', location, area };
  } catch (err) {
    // The centre point is already saved under another area name (a rare forecast gap).
    if (httpStatus(err) === 409) {
      const sameSpot =
        deps.savedLocations.find(
          (location) => location.latitude === area.latitude && location.longitude === area.longitude
        ) ?? null;
      return {
        kind: 'already_saved',
        location: sameSpot,
        area,
        message: alreadySavedMessage(area.name),
      };
    }
    return { kind: 'error', message: errorMessage(err) };
  }
}

/** Reads the position once from the browser, resolving with just the coordinates. */
export function browserPosition(options: PositionOptions): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      reject,
      options
    );
  });
}

/** Geolocation only works in a secure context (HTTPS, or http://localhost and *.localhost). */
export function canUseGeolocation(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    typeof navigator !== 'undefined' &&
    'geolocation' in navigator
  );
}

function geolocationErrorCode(err: unknown): number | null {
  if (err && typeof err === 'object' && 'code' in err && typeof err.code === 'number') {
    return err.code;
  }
  return null;
}

function httpStatus(err: unknown): number | null {
  if (err && typeof err === 'object' && 'status' in err && typeof err.status === 'number') {
    return err.status;
  }
  return null;
}

function errorMessage(err: unknown): string {
  return err instanceof Error && err.message ? err.message : 'Could not use your location';
}

import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { addMyLocation, GEOLOCATION_OPTIONS, MESSAGES, type MyLocationDeps } from './myLocation';
import type { Coordinates, CreateLocationPayload, Location, NearestArea } from './types';

const userPosition: Coordinates = { latitude: 1.3521, longitude: 103.8418 };
const bishan: NearestArea = { name: 'Bishan', latitude: 1.350772, longitude: 103.839 };

function savedLocation(id: number, area: string | null, point: Coordinates): Location {
  return {
    id,
    ...point,
    created_at: '2026-12-17T08:00:00',
    weather: {
      condition: 'Cloudy',
      observed_at: '2026-12-17T08:00:00Z',
      source: 'test',
      area,
      valid_period_text: null,
      temperature_c: null,
      humidity_percent: null,
      rainfall_mm: null,
      wind_speed_knots: null,
      wind_direction_degrees: null,
      forecast_low_c: null,
      forecast_high_c: null,
      uv_index: null,
      psi_twenty_four_hourly: null,
      pm25_one_hourly: null,
      air_quality_region: null,
      forecast_periods: [],
      daily_forecast: [],
    },
  };
}

/** Fakes for every input; each test overrides only what it needs and inspects the calls. */
function fakes(overrides: Partial<MyLocationDeps> = {}) {
  const calls = {
    positionOptions: [] as PositionOptions[],
    nearest: [] as Coordinates[],
    added: [] as CreateLocationPayload[],
  };
  const deps: MyLocationDeps = {
    getPosition: async (options) => {
      calls.positionOptions.push(options);
      return userPosition;
    },
    findNearestArea: async (position) => {
      calls.nearest.push(position);
      return bishan;
    },
    savedLocations: [],
    addLocation: async (payload) => {
      calls.added.push(payload);
      return savedLocation(7, 'Bishan', payload);
    },
    ...overrides,
  };
  return { deps, calls };
}

const geolocationError = (code: number) => Object.assign(new Error('geo'), { code });

describe('addMyLocation', () => {
  it("adds the nearest area's centre point, never the exact position", async () => {
    const { deps, calls } = fakes();

    const outcome = await addMyLocation(deps);

    expect(calls.nearest).toEqual([userPosition]);
    expect(calls.added).toEqual([{ latitude: 1.350772, longitude: 103.839 }]);
    expect(outcome).toMatchObject({ kind: 'added', area: bishan, location: { id: 7 } });
  });

  it('asks for standard accuracy, a 10 s timeout and positions up to 5 minutes old', async () => {
    const { deps, calls } = fakes();
    await addMyLocation(deps);
    expect(calls.positionOptions).toEqual([
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    ]);
    expect(GEOLOCATION_OPTIONS).toEqual(calls.positionOptions[0]);
  });

  it('selects an already saved location with the same area name instead of adding', async () => {
    // Typed in by hand at a different point in Bishan.
    const typedIn = savedLocation(3, 'Bishan', { latitude: 1.355, longitude: 103.845 });
    const other = savedLocation(4, 'Changi', { latitude: 1.357, longitude: 103.987 });
    const { deps, calls } = fakes({ savedLocations: [other, typedIn] });

    const outcome = await addMyLocation(deps);

    expect(calls.added).toEqual([]);
    expect(outcome).toEqual({
      kind: 'already_saved',
      location: typedIn,
      area: bishan,
      message: 'Bishan is already in your list',
    });
  });

  it('treats a 409 from adding as already saved and finds the location by its point', async () => {
    // Saved at the Bishan centre, but named after another area during a forecast gap.
    const sameSpot = savedLocation(5, 'Toa Payoh', { latitude: 1.350772, longitude: 103.839 });
    const { deps } = fakes({
      savedLocations: [sameSpot],
      addLocation: async () => {
        throw new ApiError('Location already exists', 409);
      },
    });

    expect(await addMyLocation(deps)).toEqual({
      kind: 'already_saved',
      location: sameSpot,
      area: bishan,
      message: 'Bishan is already in your list',
    });
  });

  it('returns a null location on a 409 when the saved list does not have it yet', async () => {
    const { deps } = fakes({
      addLocation: async () => {
        throw new ApiError('Location already exists', 409);
      },
    });
    expect(await addMyLocation(deps)).toMatchObject({ kind: 'already_saved', location: null });
  });

  it("reports the backend's outside-Singapore 422 and adds nothing", async () => {
    const { deps, calls } = fakes({
      findNearestArea: async () => {
        throw new ApiError('You appear to be outside Singapore', 422);
      },
    });

    expect(await addMyLocation(deps)).toEqual({
      kind: 'outside_singapore',
      message: 'You appear to be outside Singapore',
    });
    expect(calls.added).toEqual([]);
  });

  it.each([
    [1, 'permission_denied', MESSAGES.permissionDenied],
    [2, 'no_position', "Couldn't find your position. Try again."],
    [3, 'timed_out', MESSAGES.timedOut],
  ])('maps geolocation error code %i to %s', async (code, kind, message) => {
    const { deps, calls } = fakes({
      getPosition: async () => {
        throw geolocationError(code);
      },
    });

    expect(await addMyLocation(deps)).toEqual({ kind, message });
    expect(calls.nearest).toEqual([]);
  });

  it('tells a blocked user where to allow location access', () => {
    expect(MESSAGES.permissionDenied).toMatch(/site settings/);
  });

  it.each([
    [
      'the area lookup fails upstream',
      {
        findNearestArea: async () => {
          throw new ApiError('Weather provider rate limit reached (HTTP 429)', 502);
        },
      },
      'Weather provider rate limit reached (HTTP 429)',
    ],
    [
      'adding fails for another reason',
      {
        addLocation: async () => {
          throw new ApiError('Internal server error', 500);
        },
      },
      'Internal server error',
    ],
    [
      'the position lookup throws something unexpected',
      {
        getPosition: async () => {
          throw new Error('geolocation is not available');
        },
      },
      'geolocation is not available',
    ],
    [
      'a 422 that is not about Singapore',
      {
        findNearestArea: async () => {
          throw new ApiError('latitude and longitude are required', 422);
        },
      },
      'latitude and longitude are required',
    ],
  ])('returns an error outcome with the message when %s', async (_label, overrides, message) => {
    const { deps } = fakes(overrides as Partial<MyLocationDeps>);
    expect(await addMyLocation(deps)).toEqual({ kind: 'error', message });
  });
});

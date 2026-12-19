import { describe, expect, it } from 'vitest';
import { filterAreas, pickOutcome, savedAreaNames } from './areaPicker';
import type { ForecastArea, Location } from './types';

const area = (name: string): ForecastArea => ({ name, latitude: 1.35, longitude: 103.8 });

/** A saved location; only `id`, the point and `weather.area` matter here. */
function saved(id: number, areaName: string | null, latitude = 1.35, longitude = 103.8): Location {
  return {
    id,
    latitude,
    longitude,
    created_at: '2026-12-19T08:00:00',
    weather: {
      condition: 'Cloudy',
      observed_at: '2026-12-19T08:00:00Z',
      source: 'test',
      area: areaName,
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

// Deliberately out of order, to show the result is sorted.
const areas = [
  area('Tampines'),
  area('Jurong West'),
  area('Ang Mo Kio'),
  area('Jurong East'),
  area('Bishan'),
  area('Western Islands'),
];

const names = (list: ForecastArea[]) => list.map((a) => a.name);

describe('filterAreas', () => {
  it('returns every area, alphabetically, for empty search text', () => {
    expect(names(filterAreas(areas, ''))).toEqual([
      'Ang Mo Kio',
      'Bishan',
      'Jurong East',
      'Jurong West',
      'Tampines',
      'Western Islands',
    ]);
  });

  it('treats search text of only spaces as empty', () => {
    expect(filterAreas(areas, '   ')).toHaveLength(areas.length);
  });

  it('matches the start of a name', () => {
    expect(names(filterAreas(areas, 'tamp'))).toEqual(['Tampines']);
  });

  it('ignores upper and lower case', () => {
    expect(names(filterAreas(areas, 'TAMP'))).toEqual(['Tampines']);
    expect(names(filterAreas(areas, 'bIsHaN'))).toEqual(['Bishan']);
  });

  it('matches anywhere in the name, in alphabetical order', () => {
    expect(names(filterAreas(areas, 'west'))).toEqual(['Jurong West', 'Western Islands']);
    expect(names(filterAreas(areas, 'mo k'))).toEqual(['Ang Mo Kio']);
  });

  it('ignores spaces around the search text', () => {
    expect(names(filterAreas(areas, '  jurong '))).toEqual(['Jurong East', 'Jurong West']);
  });

  it('returns an empty list when nothing matches', () => {
    expect(filterAreas(areas, 'xyz')).toEqual([]);
  });

  it('does not reorder the list it was given', () => {
    const before = names(areas);
    filterAreas(areas, '');
    expect(names(areas)).toEqual(before);
  });
});

describe('savedAreaNames', () => {
  it('is empty when nothing is saved', () => {
    expect(savedAreaNames([])).toEqual(new Set());
  });

  it('holds the area name of each saved location', () => {
    const names = savedAreaNames([saved(1, 'Bishan'), saved(2, 'Tampines', 1.354, 103.945)]);
    expect(names).toEqual(new Set(['Bishan', 'Tampines']));
  });

  it('counts a point typed in by hand inside an area as that area', () => {
    // Not Bishan's centre (1.350772, 103.839), but its forecast area is Bishan.
    expect(savedAreaNames([saved(1, 'Bishan', 1.3508, 103.8485)]).has('Bishan')).toBe(true);
  });

  it('counts a location with no area name for no area', () => {
    expect(savedAreaNames([saved(1, null), saved(2, '')])).toEqual(new Set());
  });
});

describe('pickOutcome', () => {
  const locations = [saved(1, 'Bishan'), saved(2, 'Tampines', 1.354, 103.945), saved(3, null)];

  it('adds an area that is not saved', () => {
    expect(pickOutcome(area('Changi'), locations)).toEqual({ kind: 'add' });
  });

  it('returns the existing location for a saved area', () => {
    expect(pickOutcome(area('Tampines'), locations)).toEqual({
      kind: 'already_saved',
      location: locations[1],
    });
  });

  it('matches the name exactly, not by part of it', () => {
    expect(pickOutcome(area('Bishan East'), locations)).toEqual({ kind: 'add' });
  });

  it('adds when nothing is saved', () => {
    expect(pickOutcome(area('Bishan'), [])).toEqual({ kind: 'add' });
  });
});

import type { ForecastArea, Location } from './types';

const byName = (a: ForecastArea, b: ForecastArea) =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

/**
 * The areas whose name contains the search text, ignoring case and surrounding spaces, in
 * alphabetical order. Empty search text returns every area.
 */
export function filterAreas(areas: readonly ForecastArea[], query: string): ForecastArea[] {
  const needle = query.trim().toLowerCase();
  const matches = needle
    ? areas.filter((area) => area.name.toLowerCase().includes(needle))
    : [...areas];
  return matches.sort(byName);
}

/**
 * The names of the areas already in the user's list. A location counts as an area's when its
 * saved area name equals the area's name (docs/DECISIONS.md #12), so a point typed in by hand
 * inside Bishan counts as Bishan; a location with no area name counts for none.
 */
export function savedAreaNames(locations: readonly Location[]): Set<string> {
  const names = new Set<string>();
  for (const location of locations) {
    if (location.weather.area) names.add(location.weather.area);
  }
  return names;
}

export type PickOutcome = { kind: 'add' } | { kind: 'already_saved'; location: Location };

/** What picking an area does: add it, or select the location that already stands for it. */
export function pickOutcome(area: ForecastArea, locations: readonly Location[]): PickOutcome {
  const existing = locations.find((location) => location.weather.area === area.name);
  return existing ? { kind: 'already_saved', location: existing } : { kind: 'add' };
}

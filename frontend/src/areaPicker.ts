import type { ForecastArea } from './types';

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

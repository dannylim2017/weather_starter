import { describe, expect, it } from 'vitest';
import { filterAreas } from './areaPicker';
import type { ForecastArea } from './types';

const area = (name: string): ForecastArea => ({ name, latitude: 1.35, longitude: 103.8 });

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

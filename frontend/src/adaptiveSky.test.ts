import { describe, expect, it } from 'vitest';
import { isNight, skyFor } from './adaptiveSky';

// Times are given in Singapore time (+08:00), so the tests pass in any machine time zone.
const noon = new Date('2026-12-02T12:00:00+08:00');
const midnight = new Date('2026-12-02T00:00:00+08:00');

describe('skyFor', () => {
  it('shows a storm for thundery forecasts, day or night', () => {
    expect(skyFor('Thundery Showers', noon)).toBe('storm');
    expect(skyFor('Heavy Thundery Showers with Gusty Winds', midnight)).toBe('storm');
  });

  it('shows rain for showers and drizzle, day or night', () => {
    expect(skyFor('Light Rain', noon)).toBe('rain');
    expect(skyFor('Showers', midnight)).toBe('rain');
    expect(skyFor('Passing Showers (Night)', midnight)).toBe('rain');
  });

  it('shows a fair day sky for fair or sunny daytime forecasts', () => {
    expect(skyFor('Fair (Day)', noon)).toBe('day-fair');
    expect(skyFor('Sunny', noon)).toBe('day-fair');
  });

  it('shows a cloudy day sky for cloud, haze and unknown text in the daytime', () => {
    expect(skyFor('Partly Cloudy (Day)', noon)).toBe('day-cloud');
    expect(skyFor('Hazy', noon)).toBe('day-cloud');
    expect(skyFor(null, noon)).toBe('day-cloud');
    expect(skyFor(undefined, noon)).toBe('day-cloud');
  });

  it('shows night for dry forecasts at night', () => {
    expect(skyFor('Fair (Night)', noon)).toBe('night');
    expect(skyFor('Partly Cloudy', midnight)).toBe('night');
    expect(skyFor(null, midnight)).toBe('night');
  });
});

describe('isNight', () => {
  it('trusts a (Day) or (Night) suffix over the clock', () => {
    expect(isNight('Fair (Night)', noon)).toBe(true);
    expect(isNight('Fair (Day)', midnight)).toBe(false);
    expect(isNight('partly cloudy (NIGHT)', noon)).toBe(true);
  });

  it('uses Singapore time without a suffix: night is 19:00 to 06:59', () => {
    expect(isNight('Cloudy', new Date('2026-12-02T06:59:00+08:00'))).toBe(true);
    expect(isNight('Cloudy', new Date('2026-12-02T07:00:00+08:00'))).toBe(false);
    expect(isNight('Cloudy', new Date('2026-12-02T18:59:00+08:00'))).toBe(false);
    expect(isNight('Cloudy', new Date('2026-12-02T19:00:00+08:00'))).toBe(true);
  });

  it('reads the hour in Singapore, not in UTC', () => {
    // 11:00 UTC is 19:00 in Singapore (night); 23:30 UTC is 07:30 the next day (day).
    expect(isNight(null, new Date('2026-12-02T11:00:00Z'))).toBe(true);
    expect(isNight(null, new Date('2026-12-02T23:30:00Z'))).toBe(false);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { SingaporeWeatherClient, WeatherProviderError } from './weather.js';

const payload = {
  code: 0,
  data: {
    area_metadata: [
      { name: 'Bishan', label_location: { latitude: 1.350772, longitude: 103.839 } },
      { name: 'Jurong West', label_location: { latitude: 1.34039, longitude: 103.7 } },
      { name: 'City', label_location: { latitude: 1.292, longitude: 103.844 } },
    ],
    items: [
      {
        update_timestamp: '2026-11-16T13:06:44+08:00',
        valid_period: { text: '1.00 pm to 3.00 pm' },
        forecasts: [
          { area: 'Bishan', forecast: 'Cloudy' },
          { area: 'Jurong West', forecast: 'Thundery Showers' },
          { area: 'City', forecast: 'Partly Cloudy (Day)' },
        ],
      },
    ],
  },
};

describe('SingaporeWeatherClient.snapshotFromPayload (two-hr-forecast)', () => {
  const client = new SingaporeWeatherClient();

  it('maps the nearest forecast area to the condition card fields', () => {
    const snapshot = client.snapshotFromPayload(payload, 1.296, 103.847);

    expect(snapshot).toMatchObject({
      condition: 'Partly Cloudy (Day)',
      area: 'City',
      valid_period_text: '1.00 pm to 3.00 pm',
      observed_at: '2026-11-16T13:06:44+08:00',
      source: 'api-open.data.gov.sg',
    });
  });

  it('picks a different area for a different coordinate', () => {
    const snapshot = client.snapshotFromPayload(payload, 1.34, 103.7);
    expect(snapshot).toMatchObject({ condition: 'Thundery Showers', area: 'Jurong West' });
  });

  it('falls back to the first forecast when the nearest area has no forecast', () => {
    const sparse = structuredClone(payload);
    sparse.data.items[0].forecasts = [{ area: 'Bishan', forecast: 'Cloudy' }];

    const snapshot = client.snapshotFromPayload(sparse, 1.296, 103.847);
    expect(snapshot).toMatchObject({ condition: 'Cloudy', area: 'Bishan' });
  });

  it('throws a provider error for an error payload or an empty response', () => {
    expect(() => client.snapshotFromPayload({ code: 1, errorMsg: 'boom' }, 1.3, 103.8)).toThrow(
      WeatherProviderError
    );
    expect(() => client.snapshotFromPayload({ data: { items: [] } }, 1.3, 103.8)).toThrow(
      'Forecast response has no items'
    );
  });
});

describe('SingaporeWeatherClient.getForecastAreas', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns each area name with its centre point, skipping unusable entries', async () => {
    const withBadEntry = structuredClone(payload) as {
      data: { area_metadata: Array<{ name?: string; label_location?: object }> };
    };
    withBadEntry.data.area_metadata.push({ name: 'Nowhere', label_location: {} });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(withBadEntry));

    expect(await new SingaporeWeatherClient().getForecastAreas()).toEqual([
      { name: 'Bishan', latitude: 1.350772, longitude: 103.839 },
      { name: 'Jurong West', latitude: 1.34039, longitude: 103.7 },
      { name: 'City', latitude: 1.292, longitude: 103.844 },
    ]);
  });

  it('throws a provider error for an error payload or an empty area list', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ code: 1, errorMsg: 'x' }));
    await expect(new SingaporeWeatherClient().getForecastAreas()).rejects.toThrow('x');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ data: {} }));
    await expect(new SingaporeWeatherClient().getForecastAreas()).rejects.toThrow(
      'Forecast response has no areas'
    );
  });

  /** The 2-hour forecast answers with `payload`; every other source fails. Counts forecast calls. */
  function forecastOnly(forecast: object = payload) {
    const calls = { forecast: 0 };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).includes('two-hr-forecast')) {
        calls.forecast += 1;
        return Response.json(forecast);
      }
      return new Response('down', { status: 500 });
    });
    return calls;
  }

  it('reuses the area list from the 2-hour forecast a refresh already fetched', async () => {
    const calls = forecastOnly();
    const client = new SingaporeWeatherClient();
    await client.getCurrentWeather(1.35, 103.84);

    const areas = await client.getForecastAreas();
    expect(areas.map((a) => a.name)).toEqual(['Bishan', 'Jurong West', 'City']);
    expect(calls.forecast).toBe(1);
  });

  it('fetches the list again once the remembered one is 24 hours old', async () => {
    const calls = forecastOnly();
    let clock = Date.parse('2026-12-19T08:00:00Z');
    const client = new SingaporeWeatherClient({ now: () => clock });
    await client.getCurrentWeather(1.35, 103.84);

    clock += 24 * 60 * 60 * 1000 - 1;
    await client.getForecastAreas();
    expect(calls.forecast).toBe(1);

    clock += 1;
    await client.getForecastAreas();
    expect(calls.forecast).toBe(2);
  });

  it('does not remember an error payload as an area list', async () => {
    const calls = forecastOnly({ code: 1, errorMsg: 'x' });
    const client = new SingaporeWeatherClient();
    await client.getCurrentWeather(1.35, 103.84).catch(() => undefined);

    await expect(client.getForecastAreas()).rejects.toThrow('x');
    expect(calls.forecast).toBe(2);
  });
});

describe('SingaporeWeatherClient.fetchAirQuality (psi + pm25)', () => {
  const regionMetadata = [
    { name: 'north', labelLocation: { latitude: 1.41803, longitude: 103.82 } },
    { name: 'south', labelLocation: { latitude: 1.29587, longitude: 103.82 } },
    { name: 'east', labelLocation: { latitude: 1.35735, longitude: 103.94 } },
    { name: 'west', labelLocation: { latitude: 1.35735, longitude: 103.7 } },
    { name: 'central', labelLocation: { latitude: 1.35735, longitude: 103.82 } },
  ];
  const psi = {
    code: 0,
    data: {
      regionMetadata,
      items: [
        {
          updatedTimestamp: '2026-11-16T14:15:52+08:00',
          readings: { psi_twenty_four_hourly: { south: 50, west: 55, central: 53 } },
        },
      ],
    },
  };
  const pm25 = {
    code: 0,
    data: {
      regionMetadata,
      items: [
        {
          updatedTimestamp: '2026-11-16T14:15:52+08:00',
          readings: { pm25_one_hourly: { south: 9, west: 5, central: 6 } },
        },
      ],
    },
  };

  const respond = (routes: Record<string, unknown | number>) =>
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      const key = Object.keys(routes).find((route) => url.endsWith(`/${route}`));
      const body = key ? routes[key] : 404;
      return typeof body === 'number'
        ? new Response('{}', { status: body })
        : new Response(JSON.stringify(body), { status: 200 });
    });

  afterEach(() => vi.restoreAllMocks());

  it('returns PSI and PM2.5 for the nearest region', async () => {
    respond({ psi, pm25 });
    const result = await new SingaporeWeatherClient().fetchAirQuality(1.296, 103.847);
    expect(result).toMatchObject({ psi: 50, pm25: 9, region: 'south' });
    expect(result.timestamp).toBe('2026-11-16T14:15:52+08:00');
  });

  it('uses the west region for a western coordinate', async () => {
    respond({ psi, pm25 });
    const result = await new SingaporeWeatherClient().fetchAirQuality(1.34, 103.7);
    expect(result).toMatchObject({ psi: 55, pm25: 5, region: 'west' });
  });

  it('still returns PSI when the PM2.5 request fails', async () => {
    respond({ psi, pm25: 500 });
    const result = await new SingaporeWeatherClient().fetchAirQuality(1.296, 103.847);
    expect(result).toMatchObject({ psi: 50, pm25: null, region: 'south' });
  });

  it('throws when both requests fail', async () => {
    respond({ psi: 500, pm25: 500 });
    await expect(new SingaporeWeatherClient().fetchAirQuality(1.3, 103.8)).rejects.toThrow(
      WeatherProviderError
    );
  });
});

describe('SingaporeWeatherClient forecasts (24-hour + 4-day)', () => {
  const twentyFour = {
    code: 0,
    data: {
      records: [
        {
          updatedTimestamp: '2026-11-16T11:41:21+08:00',
          general: { temperature: { low: 24, high: 33 } },
          periods: [
            {
              timePeriod: { text: 'Midday to 6 pm 16 Nov' },
              regions: { south: { text: 'Thundery Showers' }, central: { text: 'Cloudy' } },
            },
            {
              timePeriod: { text: '6 pm 16 Nov to 6 am 17 Nov' },
              regions: { central: { text: 'Cloudy' } },
            },
            { timePeriod: { text: '6 am to Midday 17 Nov' }, regions: {} },
          ],
        },
      ],
    },
  };
  const fourDay = {
    items: [
      {
        update_timestamp: '2026-11-16T12:00:00+08:00',
        forecasts: [
          {
            date: '2026-11-17',
            forecast: 'Afternoon thundery showers',
            temperature: { low: 24, high: 33 },
          },
          { date: '2026-11-18', forecast: 'Cloudy', temperature: { low: 25, high: 32 } },
          { forecast: 'No date, dropped', temperature: { low: 1, high: 2 } },
          { date: '2026-11-19', temperature: { low: 1, high: 2 } },
        ],
      },
    ],
  };

  const respond = (routes: Record<string, unknown | number>) =>
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      const key = Object.keys(routes).find((route) => url.endsWith(`/${route}`));
      const body = key ? routes[key] : 404;
      return typeof body === 'number'
        ? new Response('{}', { status: body })
        : new Response(JSON.stringify(body), { status: 200 });
    });

  afterEach(() => vi.restoreAllMocks());

  it('maps the 24-hour forecast to the nearest region, falling back to central', async () => {
    respond({ 'twenty-four-hr-forecast': twentyFour });
    const result = await new SingaporeWeatherClient().fetchTwentyFourHourForecast(1.296, 103.847);

    expect(result.low).toBe(24);
    expect(result.high).toBe(33);
    expect(result.timestamp).toBe('2026-11-16T11:41:21+08:00');
    // south is the nearest region; the second period only has central; the third has none.
    expect(result.periods).toEqual([
      { label: 'Midday to 6 pm 16 Nov', forecast: 'Thundery Showers' },
      { label: '6 pm 16 Nov to 6 am 17 Nov', forecast: 'Cloudy' },
    ]);
  });

  it('returns nulls for a 24-hour response with no records', async () => {
    respond({ 'twenty-four-hr-forecast': { code: 0, data: { records: [] } } });
    const result = await new SingaporeWeatherClient().fetchTwentyFourHourForecast(1.3, 103.8);
    expect(result).toEqual({ low: null, high: null, periods: [], timestamp: null });
  });

  it('maps the 4-day forecast and drops entries without a date or text', async () => {
    respond({ '4-day-weather-forecast': fourDay });
    const result = await new SingaporeWeatherClient().fetchFourDayForecast();

    expect(result.timestamp).toBe('2026-11-16T12:00:00+08:00');
    expect(result.days).toEqual([
      {
        date: '2026-11-17',
        forecast: 'Afternoon thundery showers',
        temperature_low_c: 24,
        temperature_high_c: 33,
      },
      { date: '2026-11-18', forecast: 'Cloudy', temperature_low_c: 25, temperature_high_c: 32 },
    ]);
  });

  it('propagates a provider error for the 4-day forecast', async () => {
    respond({ '4-day-weather-forecast': 500 });
    await expect(new SingaporeWeatherClient().fetchFourDayForecast()).rejects.toThrow(
      WeatherProviderError
    );
  });

  it('fills forecast fields in getCurrentWeather when the other sources fail', async () => {
    respond({
      'two-hr-forecast': 500,
      'twenty-four-hr-forecast': twentyFour,
      '4-day-weather-forecast': fourDay,
    });
    const snapshot = await new SingaporeWeatherClient().getCurrentWeather(1.296, 103.847);

    expect(snapshot.condition).toBe('Unavailable');
    expect(snapshot.forecast_low_c).toBe(24);
    expect(snapshot.forecast_high_c).toBe(33);
    expect(snapshot.forecast_periods).toHaveLength(2);
    expect(snapshot.daily_forecast).toHaveLength(2);
    expect(snapshot.temperature_c).toBeNull();
  });

  describe('keeping the last good forecast', () => {
    const previous = {
      condition: 'Thundery Showers',
      observed_at: '2026-11-16T11:06:44+08:00',
      source: 'api-open.data.gov.sg',
      area: 'City',
      valid_period_text: '11.00 am to 1.00 pm',
      temperature_c: 27,
      humidity_percent: 90,
      rainfall_mm: 2,
      wind_speed_knots: 5,
      wind_direction_degrees: 180,
      forecast_low_c: 23,
      forecast_high_c: 31,
      uv_index: 1,
      psi_twenty_four_hourly: 40,
      pm25_one_hourly: 8,
      air_quality_region: 'central',
      forecast_periods: [],
      daily_forecast: [],
    };

    it('keeps the saved area, condition and observed time when the forecast call fails', async () => {
      respond({
        'two-hr-forecast': 429,
        'twenty-four-hr-forecast': twentyFour,
        '4-day-weather-forecast': fourDay,
      });
      const snapshot = await new SingaporeWeatherClient({ rateLimitWaitMs: 0 }).getCurrentWeather(
        1.296,
        103.847,
        previous
      );

      expect(snapshot.area).toBe('City');
      expect(snapshot.condition).toBe('Thundery Showers');
      expect(snapshot.observed_at).toBe('2026-11-16T11:06:44+08:00');
      expect(snapshot.valid_period_text).toBe('11.00 am to 1.00 pm');
      // Sources that did answer are still updated; failed ones are not copied over.
      expect(snapshot.forecast_high_c).toBe(33);
      expect(snapshot.temperature_c).toBeNull();
    });

    it('has nothing to keep for a location that was never refreshed', async () => {
      respond({ 'two-hr-forecast': 500, 'twenty-four-hr-forecast': twentyFour });
      // What a new location has saved before its first successful refresh (db.ts defaultWeather).
      const snapshot = await new SingaporeWeatherClient().getCurrentWeather(1.296, 103.847, {
        condition: 'Not refreshed',
        observed_at: null,
        area: null,
        valid_period_text: null,
      });

      expect(snapshot.condition).toBe('Unavailable');
      expect(snapshot.area).toBeNull();
    });

    it('replaces the saved forecast when the forecast call succeeds', async () => {
      respond({ 'two-hr-forecast': payload, 'twenty-four-hr-forecast': twentyFour });
      const snapshot = await new SingaporeWeatherClient().getCurrentWeather(
        1.296,
        103.847,
        previous
      );

      expect(snapshot.area).toBe('City');
      expect(snapshot.condition).toBe('Partly Cloudy (Day)');
      expect(snapshot.observed_at).toBe('2026-11-16T13:06:44+08:00');
    });
  });

  it('throws the provider error from getCurrentWeather when every source fails', async () => {
    respond({});
    await expect(new SingaporeWeatherClient().getCurrentWeather(1.3, 103.8)).rejects.toThrow(
      new WeatherProviderError('Weather provider returned HTTP 404')
    );
  });

  it('reports an unreachable provider when fetch itself fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));
    await expect(new SingaporeWeatherClient().getCurrentWeather(1.3, 103.8)).rejects.toThrow(
      'Unable to reach weather provider'
    );
  });
});

describe('SingaporeWeatherClient rate limits (HTTP 429)', () => {
  const uv = {
    code: 0,
    data: {
      records: [
        {
          updatedTimestamp: '2026-12-11T15:11:44+08:00',
          index: [{ hour: '2026-12-11T15:00:00+08:00', value: 5 }],
        },
      ],
    },
  };
  const rateLimited = () =>
    new Response(
      JSON.stringify({
        code: 24,
        name: 'TOO_MANY_REQUESTS',
        data: null,
        errorMsg: 'Rate limit exceeded.',
      }),
      { status: 429 }
    );

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('waits out the 10-second window before retrying, then succeeds', async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(rateLimited())
      .mockResolvedValueOnce(new Response(JSON.stringify(uv), { status: 200 }));

    const result = new SingaporeWeatherClient().fetchUvIndex();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchMock).toHaveBeenCalledTimes(1); // still inside the window: no retry yet

    await vi.advanceTimersByTimeAsync(1_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await expect(result).resolves.toMatchObject({ value: 5 });
  });

  it('gives up after three attempts and reports the rate limit', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => rateLimited());

    await expect(new SingaporeWeatherClient({ rateLimitWaitMs: 0 }).fetchUvIndex()).rejects.toThrow(
      'Weather provider rate limit reached (HTTP 429)'
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('does not retry other HTTP errors', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => new Response('{}', { status: 500 }));

    await expect(new SingaporeWeatherClient({ rateLimitWaitMs: 0 }).fetchUvIndex()).rejects.toThrow(
      'Weather provider returned HTTP 500'
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  WeatherProviderError,
  type ForecastArea,
  type SavedForecast,
  type WeatherSnapshot,
} from './weather.js';

const weather: WeatherSnapshot = {
  condition: 'Light Rain',
  observed_at: '2026-12-17T08:00:00Z',
  source: 'test',
  area: 'Ang Mo Kio',
  valid_period_text: '8 AM to 10 AM',
  temperature_c: 27,
  humidity_percent: 88,
  rainfall_mm: 1.2,
  wind_speed_knots: 6,
  wind_direction_degrees: 30,
  forecast_low_c: 24,
  forecast_high_c: 31,
  uv_index: 3,
  psi_twenty_four_hourly: 35,
  pm25_one_hourly: 12,
  air_quality_region: 'north',
  forecast_periods: [{ label: 'Now', forecast: 'Light Rain' }],
  daily_forecast: [
    { date: '2026-12-17', forecast: 'Showers', temperature_low_c: 24, temperature_high_c: 31 },
  ],
};

const areas: ForecastArea[] = [
  { name: 'Ang Mo Kio', latitude: 1.375, longitude: 103.839 },
  { name: 'Bishan', latitude: 1.350772, longitude: 103.839 },
  { name: 'Changi', latitude: 1.357, longitude: 103.987 },
];

interface WeatherCall {
  latitude: number;
  longitude: number;
  previous: SavedForecast | null | undefined;
}

describe('backend API', () => {
  let tempDir: string;
  let app: Awaited<ReturnType<typeof import('./server.js').createApp>>;
  let resetStore: typeof import('./db.js').resetStore;
  let weatherFailure: Error | null = null;
  let calls: WeatherCall[] = [];

  beforeAll(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'weather-starter-api-test-'));
    process.env.DATABASE_PATH = join(tempDir, 'weather.db');
    process.env.LOG_LEVEL = 'silent';

    ({ resetStore } = await import('./db.js'));
    const { createApp } = await import('./server.js');
    app = await createApp({
      serveFrontend: false,
      enableRequestLogging: false,
      weatherClient: {
        async getCurrentWeather(latitude, longitude, previous) {
          calls.push({ latitude, longitude, previous });
          if (weatherFailure) throw weatherFailure;
          return weather;
        },
        async getForecastAreas() {
          return areas;
        },
      },
    });
  });

  beforeEach(async () => {
    await resetStore();
    weatherFailure = null;
    calls = [];
  });

  afterAll(async () => {
    const { closeDatabase } = await import('./db.js');
    closeDatabase();
    await rm(tempDir, { recursive: true, force: true });
  });

  describe('GET /health', () => {
    it('reports healthy', async () => {
      const response = await request(app).get('/health').expect(200);
      expect(response.body).toEqual({ status: 'healthy' });
    });
  });

  describe('POST /api/logs', () => {
    it('accepts a valid frontend event', async () => {
      await request(app)
        .post('/api/logs')
        .send({ event: 'location.add', metadata: { id: 1 }, page: '/' })
        .expect(204);
    });

    it.each([
      ['missing', {}],
      ['not a string', { event: 42 }],
      ['too short', { event: 'a' }],
      ['starting with a digit', { event: '1click' }],
      ['containing spaces', { event: 'location add' }],
      ['uppercase', { event: 'Location.Add' }],
      ['longer than 64 characters', { event: `a${'b'.repeat(64)}` }],
    ])('rejects an event that is %s', async (_label, body) => {
      const response = await request(app).post('/api/logs').send(body).expect(422);
      expect(response.body).toEqual({ detail: 'event is required' });
    });
  });

  describe('GET /api/locations', () => {
    it('returns an empty list when nothing is saved', async () => {
      const response = await request(app).get('/api/locations').expect(200);
      expect(response.body).toEqual({ locations: [] });
    });

    it('returns the newest location first', async () => {
      await request(app).post('/api/locations').send({ latitude: 1.3, longitude: 103.8 });
      await request(app).post('/api/locations').send({ latitude: 1.4, longitude: 103.9 });

      const response = await request(app).get('/api/locations').expect(200);
      expect(response.body.locations.map((location: { id: number }) => location.id)).toEqual([
        2, 1,
      ]);
    });
  });

  describe('POST /api/locations', () => {
    it('saves the full weather snapshot from the client', async () => {
      const response = await request(app)
        .post('/api/locations')
        .send({ latitude: 1.37, longitude: 103.85 })
        .expect(201);

      expect(response.body).toMatchObject({ id: 1, latitude: 1.37, longitude: 103.85, weather });
      expect(response.body.created_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
      expect(response.body).not.toHaveProperty('weather_error');
      expect(calls).toEqual([{ latitude: 1.37, longitude: 103.85, previous: undefined }]);
    });

    it('accepts coordinates sent as numeric strings', async () => {
      const response = await request(app)
        .post('/api/locations')
        .send({ latitude: '1.35', longitude: '103.82' })
        .expect(201);
      expect(response.body).toMatchObject({ latitude: 1.35, longitude: 103.82 });
    });

    it('accepts coordinates on the Singapore boundary', async () => {
      await request(app)
        .post('/api/locations')
        .send({ latitude: 1.1, longitude: 103.6 })
        .expect(201);
      await request(app)
        .post('/api/locations')
        .send({ latitude: 1.5, longitude: 104.1 })
        .expect(201);
    });

    it.each([
      ['no body', undefined],
      ['no longitude', { latitude: 1.35 }],
      ['no latitude', { longitude: 103.85 }],
      ['non-numeric latitude', { latitude: 'north', longitude: 103.85 }],
    ])('returns 422 for %s', async (_label, body) => {
      const response = await request(app).post('/api/locations').send(body).expect(422);
      expect(response.body).toEqual({ detail: 'latitude and longitude are required' });
      expect(calls).toHaveLength(0);
    });

    it.each([
      ['latitude below 1.1', { latitude: 1.09, longitude: 103.85 }],
      ['latitude above 1.5', { latitude: 1.51, longitude: 103.85 }],
      ['longitude below 103.6', { latitude: 1.35, longitude: 103.59 }],
      ['longitude above 104.1', { latitude: 1.35, longitude: 104.11 }],
      ['coordinates elsewhere (London)', { latitude: 51.5, longitude: -0.12 }],
    ])('returns 422 for %s', async (_label, body) => {
      const response = await request(app).post('/api/locations').send(body).expect(422);
      expect(response.body.detail).toMatch(/within Singapore/);
      expect(calls).toHaveLength(0);

      const list = await request(app).get('/api/locations').expect(200);
      expect(list.body.locations).toHaveLength(0);
    });

    it('returns 409 for a duplicate location and does not fetch weather again', async () => {
      await request(app)
        .post('/api/locations')
        .send({ latitude: 1.35, longitude: 103.85 })
        .expect(201);

      const response = await request(app)
        .post('/api/locations')
        .send({ latitude: 1.35, longitude: 103.85 })
        .expect(409);
      expect(response.body).toEqual({ detail: 'Location already exists' });
      expect(calls).toHaveLength(1);

      const list = await request(app).get('/api/locations').expect(200);
      expect(list.body.locations).toHaveLength(1);
    });

    it('keeps the default weather when the provider fails', async () => {
      weatherFailure = new WeatherProviderError('Weather provider returned HTTP 429');

      const response = await request(app)
        .post('/api/locations')
        .send({ latitude: 1.35, longitude: 103.85 })
        .expect(201);
      expect(response.body.weather_error).toBe('Weather provider returned HTTP 429');
      expect(response.body.weather).toMatchObject({
        condition: 'Not refreshed',
        source: 'not-refreshed',
        observed_at: null,
        area: null,
      });

      // weather_error is only on the create response, not stored.
      const saved = await request(app).get(`/api/locations/${response.body.id}`).expect(200);
      expect(saved.body).not.toHaveProperty('weather_error');
      expect(saved.body.weather.condition).toBe('Not refreshed');
    });

    it('returns 500 without details for an unexpected weather client error', async () => {
      weatherFailure = new Error('database exploded: secret details');

      const response = await request(app)
        .post('/api/locations')
        .send({ latitude: 1.35, longitude: 103.85 })
        .expect(500);
      expect(response.body).toEqual({ detail: 'Internal server error' });
    });
  });

  describe('GET /api/locations/:locationId', () => {
    it('returns a saved location', async () => {
      const created = await request(app)
        .post('/api/locations')
        .send({ latitude: 1.35, longitude: 103.85 })
        .expect(201);

      const response = await request(app).get(`/api/locations/${created.body.id}`).expect(200);
      expect(response.body).toEqual(created.body);
    });

    it('returns 404 for an unknown id', async () => {
      const response = await request(app).get('/api/locations/999').expect(404);
      expect(response.body).toEqual({ detail: 'Location not found' });
    });

    it('returns 404 for a non-numeric id', async () => {
      const response = await request(app).get('/api/locations/abc').expect(404);
      expect(response.body).toEqual({ detail: 'Location not found' });
    });
  });

  describe('DELETE /api/locations/:locationId', () => {
    it('returns 404 for a fractional id', async () => {
      await request(app).delete('/api/locations/1.5').expect(404);
    });

    it('removes only the requested location', async () => {
      const first = await request(app)
        .post('/api/locations')
        .send({ latitude: 1.3, longitude: 103.8 })
        .expect(201);
      const second = await request(app)
        .post('/api/locations')
        .send({ latitude: 1.4, longitude: 103.9 })
        .expect(201);

      const response = await request(app).delete(`/api/locations/${first.body.id}`).expect(204);
      expect(response.text).toBe('');

      const list = await request(app).get('/api/locations').expect(200);
      expect(list.body.locations.map((location: { id: number }) => location.id)).toEqual([
        second.body.id,
      ]);
    });
  });

  describe('area routes: GET /api/areas and POST /api/areas/nearest', () => {
    // Each test gets its own app, so its own empty area cache, fake area source and clock.
    let clock: number;
    let areaCalls: number;
    let areaFailure: Error | null;
    let areasApp: typeof app;

    beforeEach(async () => {
      clock = Date.parse('2026-12-17T08:00:00Z');
      areaCalls = 0;
      areaFailure = null;
      const { createApp } = await import('./server.js');
      areasApp = await createApp({
        serveFrontend: false,
        enableRequestLogging: false,
        now: () => clock,
        weatherClient: {
          async getCurrentWeather() {
            return weather;
          },
          async getForecastAreas() {
            areaCalls += 1;
            if (areaFailure) throw areaFailure;
            return areas;
          },
        },
      });
    });

    const nearest = (body: object | undefined) =>
      request(areasApp).post('/api/areas/nearest').send(body);
    const listAreas = () => request(areasApp).get('/api/areas');

    it('GET /api/areas lists every area with its name and centre point', async () => {
      const response = await listAreas().expect(200);
      expect(response.body).toEqual(areas);
    });

    it('GET /api/areas and the nearest-area lookup share one cached list', async () => {
      await listAreas().expect(200);
      await nearest({ latitude: 1.35, longitude: 103.84 }).expect(200);
      await listAreas().expect(200);
      expect(areaCalls).toBe(1);
    });

    it('GET /api/areas reuses the list for 24 hours, then fetches it again', async () => {
      await listAreas().expect(200);
      clock += 24 * 60 * 60 * 1000 - 1;
      await listAreas().expect(200);
      expect(areaCalls).toBe(1);
      clock += 1;
      await listAreas().expect(200);
      expect(areaCalls).toBe(2);
    });

    it('GET /api/areas keeps serving an expired list when the refetch fails', async () => {
      await listAreas().expect(200);
      clock += 25 * 60 * 60 * 1000;
      areaFailure = new WeatherProviderError('Unable to reach weather provider');
      const response = await listAreas().expect(200);
      expect(response.body).toEqual(areas);
      expect(areaCalls).toBe(2);
    });

    it('GET /api/areas returns 502 with the provider message when no list has ever loaded', async () => {
      areaFailure = new WeatherProviderError('Unable to reach weather provider');
      const response = await listAreas().expect(502);
      expect(response.body).toEqual({ detail: 'Unable to reach weather provider' });
    });

    it('GET /api/areas says data.gov.sg is busy when it is rate-limited', async () => {
      areaFailure = new WeatherProviderError('Weather provider rate limit reached (HTTP 429)');
      const response = await listAreas().expect(502);
      expect(response.body).toEqual({
        detail: 'data.gov.sg is busy right now. Try again in a few seconds.',
      });
    });

    it('GET /api/areas returns 500 without details for an unexpected client error', async () => {
      areaFailure = new TypeError('secret details');
      const response = await listAreas().expect(500);
      expect(response.body).toEqual({ detail: 'Internal server error' });
    });

    it('returns the nearest area and its centre point, not the position sent', async () => {
      const response = await nearest({ latitude: 1.3521, longitude: 103.8418 }).expect(200);
      expect(response.body).toEqual({ name: 'Bishan', latitude: 1.350772, longitude: 103.839 });
    });

    it('picks a different area for a different position', async () => {
      const response = await nearest({ latitude: 1.36, longitude: 103.98 }).expect(200);
      expect(response.body.name).toBe('Changi');
    });

    it('accepts coordinates sent as numeric strings', async () => {
      const response = await nearest({ latitude: '1.376', longitude: '103.84' }).expect(200);
      expect(response.body.name).toBe('Ang Mo Kio');
    });

    it.each([
      ['no body', undefined],
      ['no longitude', { latitude: 1.35 }],
      ['no latitude', { longitude: 103.85 }],
      ['non-numeric latitude', { latitude: 'north', longitude: 103.85 }],
      ['null longitude', { latitude: 1.35, longitude: null }],
      ['empty latitude', { latitude: '', longitude: 103.85 }],
    ])('returns 422 for %s', async (_label, body) => {
      const response = await nearest(body).expect(422);
      expect(response.body).toEqual({ detail: 'latitude and longitude are required' });
      expect(areaCalls).toBe(0);
    });

    it.each([
      ['latitude below 1.1', { latitude: 1.09, longitude: 103.85 }],
      ['latitude above 1.5', { latitude: 1.51, longitude: 103.85 }],
      ['longitude below 103.6', { latitude: 1.35, longitude: 103.59 }],
      ['longitude above 104.1', { latitude: 1.35, longitude: 104.11 }],
      ['a position in London', { latitude: 51.5, longitude: -0.12 }],
    ])('returns 422 outside Singapore: %s', async (_label, body) => {
      const response = await nearest(body).expect(422);
      expect(response.body).toEqual({ detail: 'You appear to be outside Singapore' });
      expect(areaCalls).toBe(0);
    });

    it('accepts positions on the edges of the Singapore box', async () => {
      await nearest({ latitude: 1.1, longitude: 103.6 }).expect(200);
      await nearest({ latitude: 1.5, longitude: 104.1 }).expect(200);
    });

    it('returns 502 with the provider message when no area list has ever loaded', async () => {
      areaFailure = new WeatherProviderError('Unable to reach weather provider');
      const response = await nearest({ latitude: 1.35, longitude: 103.84 }).expect(502);
      expect(response.body).toEqual({ detail: 'Unable to reach weather provider' });
    });

    it('says data.gov.sg is busy when the area list is rate-limited', async () => {
      areaFailure = new WeatherProviderError('Weather provider rate limit reached (HTTP 429)');
      const response = await nearest({ latitude: 1.35, longitude: 103.84 }).expect(502);
      expect(response.body).toEqual({
        detail: 'data.gov.sg is busy right now. Try again in a few seconds.',
      });
    });

    it('returns 500 without details for an unexpected client error', async () => {
      areaFailure = new TypeError('secret details');
      const response = await nearest({ latitude: 1.35, longitude: 103.84 }).expect(500);
      expect(response.body).toEqual({ detail: 'Internal server error' });
    });

    it('reuses the area list for 24 hours', async () => {
      await nearest({ latitude: 1.35, longitude: 103.84 }).expect(200);
      clock += 24 * 60 * 60 * 1000 - 1;
      await nearest({ latitude: 1.36, longitude: 103.98 }).expect(200);
      expect(areaCalls).toBe(1);
    });

    it('fetches the area list again after 24 hours', async () => {
      await nearest({ latitude: 1.35, longitude: 103.84 }).expect(200);
      clock += 24 * 60 * 60 * 1000;
      await nearest({ latitude: 1.35, longitude: 103.84 }).expect(200);
      expect(areaCalls).toBe(2);
    });

    it('keeps serving an expired list when the refetch fails', async () => {
      await nearest({ latitude: 1.35, longitude: 103.84 }).expect(200);
      clock += 25 * 60 * 60 * 1000;
      areaFailure = new WeatherProviderError('Unable to reach weather provider');

      const response = await nearest({ latitude: 1.35, longitude: 103.84 }).expect(200);
      expect(response.body.name).toBe('Bishan');
      expect(areaCalls).toBe(2);
    });

    it('does not save a location', async () => {
      await nearest({ latitude: 1.35, longitude: 103.84 }).expect(200);
      const list = await request(app).get('/api/locations').expect(200);
      expect(list.body.locations).toHaveLength(0);
    });
  });

  describe('POST /api/locations/:locationId/refresh', () => {
    it('returns 404 for an unknown id without calling the weather client', async () => {
      const response = await request(app).post('/api/locations/999/refresh').expect(404);
      expect(response.body).toEqual({ detail: 'Location not found' });
      expect(calls).toHaveLength(0);
    });

    it('returns 404 for a non-numeric id', async () => {
      await request(app).post('/api/locations/abc/refresh').expect(404);
      expect(calls).toHaveLength(0);
    });

    it('refreshes a location that had no weather yet', async () => {
      weatherFailure = new WeatherProviderError('Unable to reach weather provider');
      const created = await request(app)
        .post('/api/locations')
        .send({ latitude: 1.35, longitude: 103.85 })
        .expect(201);
      weatherFailure = null;
      calls = [];

      const response = await request(app)
        .post(`/api/locations/${created.body.id}/refresh`)
        .expect(200);
      expect(response.body).toMatchObject({ id: created.body.id, weather });
      expect(calls).toHaveLength(1);
      expect(calls[0]).toMatchObject({ latitude: 1.35, longitude: 103.85 });
      expect(calls[0].previous).toMatchObject({ condition: 'Not refreshed', observed_at: null });

      const saved = await request(app).get(`/api/locations/${created.body.id}`).expect(200);
      expect(saved.body.weather).toEqual(weather);
    });

    it('returns 500 without details for an unexpected weather client error', async () => {
      const created = await request(app)
        .post('/api/locations')
        .send({ latitude: 1.35, longitude: 103.85 })
        .expect(201);

      weatherFailure = new TypeError('Cannot read properties of undefined');
      const response = await request(app)
        .post(`/api/locations/${created.body.id}/refresh`)
        .expect(500);
      expect(response.body).toEqual({ detail: 'Internal server error' });

      const saved = await request(app).get(`/api/locations/${created.body.id}`).expect(200);
      expect(saved.body.weather).toEqual(weather);
    });
  });
});

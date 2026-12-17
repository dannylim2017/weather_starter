import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WeatherProviderError, type SavedForecast, type WeatherSnapshot } from '../weather.js';

const weather: WeatherSnapshot = {
  condition: 'Cloudy',
  observed_at: '2026-05-04T00:00:00Z',
  source: 'test',
  area: 'Bishan',
  valid_period_text: 'Now',
  temperature_c: 29,
  humidity_percent: 80,
  rainfall_mm: 0,
  wind_speed_knots: 4,
  wind_direction_degrees: 180,
  forecast_low_c: 25,
  forecast_high_c: 32,
  uv_index: 7,
  psi_twenty_four_hourly: 42,
  pm25_one_hourly: 9,
  air_quality_region: 'central',
  forecast_periods: [{ label: 'Now', forecast: 'Cloudy' }],
  daily_forecast: [
    { date: '2026-05-04', forecast: 'Cloudy', temperature_low_c: 25, temperature_high_c: 32 },
  ],
};

describe('locations API', () => {
  let tempDir: string;
  let weatherFailure: WeatherProviderError | null = null;
  let previousSeen: SavedForecast | null | undefined;
  let app: Awaited<ReturnType<typeof import('../server.js').createApp>>;

  beforeAll(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'weather-starter-test-'));
    process.env.DATABASE_PATH = join(tempDir, 'weather.db');
    process.env.LOG_LEVEL = 'silent';

    const { createApp } = await import('../server.js');
    app = await createApp({
      serveFrontend: false,
      enableRequestLogging: false,
      weatherClient: {
        async getCurrentWeather(_latitude, _longitude, previous) {
          previousSeen = previous;
          if (weatherFailure) throw weatherFailure;
          return weather;
        },
        async getForecastAreas() {
          return [];
        },
      },
    });
  });

  afterAll(async () => {
    const { closeDatabase } = await import('../db.js');
    closeDatabase();
    await rm(tempDir, { recursive: true, force: true });
  });

  it('refreshes weather when a location is created', async () => {
    const response = await request(app)
      .post('/api/locations')
      .send({ latitude: 1.35, longitude: 103.85 })
      .expect(201);

    expect(response.body).toMatchObject({
      id: 1,
      latitude: 1.35,
      longitude: 103.85,
      weather: {
        condition: 'Cloudy',
        area: 'Bishan',
        temperature_c: 29,
      },
    });

    const listResponse = await request(app).get('/api/locations').expect(200);
    expect(listResponse.body.locations).toHaveLength(1);
    expect(listResponse.body.locations[0].weather.condition).toBe('Cloudy');
  });

  it('deletes a location and returns 404 for unknown ids', async () => {
    const created = await request(app)
      .post('/api/locations')
      .send({ latitude: 1.3, longitude: 103.9 })
      .expect(201);

    await request(app).delete(`/api/locations/${created.body.id}`).expect(204);
    await request(app).get(`/api/locations/${created.body.id}`).expect(404);
    await request(app).delete(`/api/locations/${created.body.id}`).expect(404);
    await request(app).delete('/api/locations/abc').expect(404);

    const listResponse = await request(app).get('/api/locations').expect(200);
    expect(listResponse.body.locations).toHaveLength(1);
  });

  it('returns 502 with the provider error on refresh and keeps the saved weather', async () => {
    const created = await request(app)
      .post('/api/locations')
      .send({ latitude: 1.32, longitude: 103.8 })
      .expect(201);

    weatherFailure = new WeatherProviderError('Unable to reach weather provider');
    try {
      const response = await request(app)
        .post(`/api/locations/${created.body.id}/refresh`)
        .expect(502);
      expect(response.body).toEqual({ detail: 'Unable to reach weather provider' });
    } finally {
      weatherFailure = null;
    }

    const saved = await request(app).get(`/api/locations/${created.body.id}`).expect(200);
    expect(saved.body.weather.condition).toBe('Cloudy');
    expect(saved.body.weather.temperature_c).toBe(29);
  });

  it('passes the saved weather to the client on refresh', async () => {
    const created = await request(app)
      .post('/api/locations')
      .send({ latitude: 1.34, longitude: 103.85 })
      .expect(201);

    await request(app).post(`/api/locations/${created.body.id}/refresh`).expect(200);
    expect(previousSeen?.condition).toBe('Cloudy');
    expect(previousSeen?.observed_at).toBe(weather.observed_at);
  });

  it('still creates the location but reports the weather error', async () => {
    weatherFailure = new WeatherProviderError('Weather provider returned HTTP 503');
    try {
      const response = await request(app)
        .post('/api/locations')
        .send({ latitude: 1.4, longitude: 103.95 })
        .expect(201);
      expect(response.body.weather_error).toBe('Weather provider returned HTTP 503');
      expect(response.body.weather?.condition ?? null).not.toBe('Unavailable');
    } finally {
      weatherFailure = null;
    }
  });
});

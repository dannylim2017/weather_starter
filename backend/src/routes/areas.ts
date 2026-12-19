import type { Router } from 'express';
import { Router as createRouter } from 'express';
import {
  isInSingapore,
  isRateLimitError,
  nearestForecastArea,
  WeatherProviderError,
  type ForecastArea,
} from '../weather.js';
import { logger } from '../logger.js';
import type { WeatherClient } from './locations.js';

export const AREA_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export const RATE_LIMIT_MESSAGE = 'data.gov.sg is busy right now. Try again in a few seconds.';

/** The 502 message: a plain one for a rate limit, the provider's own for anything else. */
function providerMessage(error: WeatherProviderError): string {
  return isRateLimitError(error) ? RATE_LIMIT_MESSAGE : error.message;
}

interface AreasRouterOptions {
  weatherClient: Pick<WeatherClient, 'getForecastAreas'>;
  /** Clock for the area cache, in milliseconds; injectable so tests can expire the cache. */
  now?: () => number;
}

/**
 * Keeps the forecast area list in memory for 24 hours. After that a refetch is tried, and if it
 * fails the old list keeps being used; an error only reaches the caller when no list ever loaded.
 */
class AreaCache {
  private areas: ForecastArea[] | null = null;
  private loadedAt = 0;
  private pending: Promise<ForecastArea[]> | null = null;

  constructor(
    private readonly client: Pick<WeatherClient, 'getForecastAreas'>,
    private readonly now: () => number
  ) {}

  async get(): Promise<ForecastArea[]> {
    if (this.areas && this.now() - this.loadedAt < AREA_CACHE_TTL_MS) return this.areas;
    // One fetch at a time: parallel clicks share it instead of spending more of the rate limit.
    this.pending ??= this.load().finally(() => {
      this.pending = null;
    });
    return this.pending;
  }

  private async load(): Promise<ForecastArea[]> {
    try {
      const areas = await this.client.getForecastAreas();
      this.areas = areas;
      this.loadedAt = this.now();
      return areas;
    } catch (error) {
      if (!this.areas) throw error;
      logger.warn({ err: error }, 'forecast area refetch failed; using the cached list');
      return this.areas;
    }
  }
}

/** A finite number, or a numeric string; null, '' and anything else are not coordinates. */
function coordinate(value: unknown): number | null {
  if (typeof value !== 'number' && !(typeof value === 'string' && value.trim() !== '')) {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function createAreasRouter(options: AreasRouterOptions): Router {
  const router: Router = createRouter();
  const cache = new AreaCache(options.weatherClient, options.now ?? Date.now);

  // The area picker's list; the same cached list the nearest-area lookup uses.
  router.get('/areas', async (_request, response, next) => {
    try {
      const areas = await cache.get();
      response.json(
        areas.map((area) => ({
          name: area.name,
          latitude: area.latitude,
          longitude: area.longitude,
        }))
      );
    } catch (error) {
      if (error instanceof WeatherProviderError) {
        response.status(502).json({ detail: providerMessage(error) });
        return;
      }
      next(error);
    }
  });

  // POST with a body, not GET with a query string: the request logger writes full URLs to the
  // app log, and the user's exact position must not end up there.
  router.post('/areas/nearest', async (request, response, next) => {
    try {
      const latitude = coordinate(request.body?.latitude);
      const longitude = coordinate(request.body?.longitude);
      if (latitude === null || longitude === null) {
        response.status(422).json({ detail: 'latitude and longitude are required' });
        return;
      }
      if (!isInSingapore(latitude, longitude)) {
        response.status(422).json({ detail: 'You appear to be outside Singapore' });
        return;
      }

      const area = nearestForecastArea(await cache.get(), latitude, longitude);
      if (!area) throw new WeatherProviderError('Forecast response has no areas');
      response.json({ name: area.name, latitude: area.latitude, longitude: area.longitude });
    } catch (error) {
      if (error instanceof WeatherProviderError) {
        response.status(502).json({ detail: providerMessage(error) });
        return;
      }
      next(error);
    }
  });

  return router;
}

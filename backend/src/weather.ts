export class WeatherProviderError extends Error {}

/** The Singapore box the API accepts (inclusive): latitude 1.1-1.5, longitude 103.6-104.1. */
export function isInSingapore(latitude: number, longitude: number): boolean {
  return 1.1 <= latitude && latitude <= 1.5 && 103.6 <= longitude && longitude <= 104.1;
}

interface ForecastPayload {
  code?: number;
  errorMsg?: string;
  data?: ForecastRoot;
  area_metadata?: AreaMetadata[];
  items?: ForecastItem[];
}

interface ForecastRoot {
  area_metadata?: AreaMetadata[];
  items?: ForecastItem[];
}

interface AreaMetadata {
  name?: string;
  label_location?: {
    latitude?: number | string;
    longitude?: number | string;
  };
}

interface ForecastItem {
  update_timestamp?: string;
  timestamp?: string;
  valid_period?: {
    text?: string;
  };
  forecasts?: Array<{
    area?: string;
    forecast?: string;
  }>;
}

interface ReadingPayload {
  code?: number;
  errorMsg?: string;
  data?: {
    stations?: WeatherStation[];
    readings?: WeatherReading[];
    readingType?: string;
    readingUnit?: string;
  };
}

interface WeatherStation {
  id?: string;
  name?: string;
  location?: {
    latitude?: number | string;
    longitude?: number | string;
  };
}

interface WeatherReading {
  timestamp?: string;
  data?: Array<{
    stationId?: string;
    value?: number | string;
  }>;
}

interface RegionMetadata {
  name?: string;
  labelLocation?: {
    latitude?: number | string;
    longitude?: number | string;
  };
}

interface UvPayload {
  code?: number;
  errorMsg?: string;
  data?: {
    records?: Array<{
      timestamp?: string;
      updatedTimestamp?: string;
      index?: Array<{
        hour?: string;
        value?: number | string;
      }>;
    }>;
  };
}

interface PsiPayload {
  code?: number;
  errorMsg?: string;
  data?: {
    regionMetadata?: RegionMetadata[];
    items?: Array<{
      timestamp?: string;
      updatedTimestamp?: string;
      readings?: Record<string, Record<string, number | string>>;
    }>;
  };
}

interface TwentyFourHourPayload {
  code?: number;
  errorMsg?: string;
  data?: {
    records?: Array<{
      timestamp?: string;
      updatedTimestamp?: string;
      general?: {
        temperature?: {
          low?: number | string;
          high?: number | string;
        };
      };
      periods?: Array<{
        timePeriod?: {
          start?: string;
          text?: string;
        };
        regions?: Record<string, { text?: string; code?: string }>;
      }>;
    }>;
  };
}

interface FourDayPayload {
  items?: Array<{
    update_timestamp?: string;
    timestamp?: string;
    forecasts?: Array<{
      date?: string;
      timestamp?: string;
      forecast?: string;
      temperature?: {
        low?: number | string;
        high?: number | string;
      };
    }>;
  }>;
}

export interface ForecastPeriod {
  label: string;
  forecast: string;
}

export interface DailyForecast {
  date: string;
  forecast: string;
  temperature_low_c: number | null;
  temperature_high_c: number | null;
}

export interface WeatherSnapshot {
  condition: string;
  observed_at: string;
  source: string;
  area: string | null;
  valid_period_text: string | null;
  temperature_c: number | null;
  humidity_percent: number | null;
  rainfall_mm: number | null;
  wind_speed_knots: number | null;
  wind_direction_degrees: number | null;
  forecast_low_c: number | null;
  forecast_high_c: number | null;
  uv_index: number | null;
  psi_twenty_four_hourly: number | null;
  pm25_one_hourly: number | null;
  air_quality_region: string | null;
  forecast_periods: ForecastPeriod[];
  daily_forecast: DailyForecast[];
}

/** A 2-hour-forecast area and its centre point (the `label_location` data.gov.sg publishes). */
export interface ForecastArea {
  name: string;
  latitude: number;
  longitude: number;
}

/** The saved forecast fields a refresh can fall back to (nullable, as stored in the database). */
export interface SavedForecast {
  condition: string | null;
  observed_at: string | null;
  area: string | null;
  valid_period_text: string | null;
}

/** How long the area list from an earlier 2-hour forecast may be reused by `getForecastAreas()`. */
export const FORECAST_AREA_REUSE_MS = 24 * 60 * 60 * 1000;

/** True for the provider error a 429 (rate limit) produces, after its retries ran out. */
export function isRateLimitError(error: unknown): boolean {
  return error instanceof WeatherProviderError && error.message.includes('429');
}

export class SingaporeWeatherClient {
  // The area list from the last 2-hour forecast this client fetched, by any caller.
  private lastAreas: { areas: ForecastArea[]; at: number } | null = null;

  constructor(
    private readonly options: {
      baseUrl?: string;
      apiKey?: string;
      timeoutMs?: number;
      userAgent?: string;
      rateLimitWaitMs?: number;
      /** Clock for reusing the area list, in milliseconds; injectable for tests. */
      now?: () => number;
    } = {}
  ) {}

  private now(): number {
    return (this.options.now ?? Date.now)();
  }

  /**
   * `previous` is the location's saved weather. If the 2-hour forecast call fails, its area,
   * condition, valid period and observed time are kept instead of being wiped to 'Unavailable'.
   */
  async getCurrentWeather(
    latitude: number,
    longitude: number,
    previous?: SavedForecast | null
  ): Promise<WeatherSnapshot> {
    // Sequential on purpose: data.gov.sg rate-limits bursts of parallel requests (HTTP 429)
    // when no API key is configured, which would leave most fields empty.
    const settle = async <T>(task: () => Promise<T>): Promise<PromiseSettledResult<T>> =>
      task().then(
        (value) => ({ status: 'fulfilled', value }) as const,
        (reason: unknown) => ({ status: 'rejected', reason }) as const
      );
    const forecast = await settle(() => this.fetchLatestForecastPayload());
    const temperature = await settle(() =>
      this.fetchNearestReading('air-temperature', latitude, longitude)
    );
    const humidity = await settle(() =>
      this.fetchNearestReading('relative-humidity', latitude, longitude)
    );
    const rainfall = await settle(() => this.fetchNearestReading('rainfall', latitude, longitude));
    const windSpeed = await settle(() =>
      this.fetchNearestReading('wind-speed', latitude, longitude)
    );
    const windDirection = await settle(() =>
      this.fetchNearestReading('wind-direction', latitude, longitude)
    );
    const uv = await settle(() => this.fetchUvIndex());
    const air = await settle(() => this.fetchAirQuality(latitude, longitude));
    const today = await settle(() => this.fetchTwentyFourHourForecast(latitude, longitude));
    const days = await settle(() => this.fetchFourDayForecast());

    // If every source failed, there is nothing worth saving: surface the provider error so the
    // caller can report it (refresh returns 502) instead of overwriting data with 'Unavailable'.
    const results = [
      forecast,
      temperature,
      humidity,
      rainfall,
      windSpeed,
      windDirection,
      uv,
      air,
      today,
      days,
    ];
    if (results.every((result) => result.status === 'rejected')) {
      const reasons = results.map((result) => (result as PromiseRejectedResult).reason);
      const providerError = reasons.find((reason) => reason instanceof WeatherProviderError);
      throw providerError ?? new WeatherProviderError('Weather provider is unavailable');
    }

    let snapshot = this.emptyForecastSnapshot();
    let forecastLoaded = false;
    if (forecast.status === 'fulfilled') {
      try {
        snapshot = this.snapshotFromPayload(forecast.value, latitude, longitude);
        forecastLoaded = true;
      } catch {
        // keep the empty snapshot; other sources may still fill in values
      }
    }
    // A failed forecast call (often a 429 under the rate limit) should not erase a location's
    // last good forecast. `observed_at` is empty or null until a forecast has loaded once.
    if (!forecastLoaded && previous?.observed_at) {
      snapshot.condition = previous.condition ?? snapshot.condition;
      snapshot.observed_at = previous.observed_at;
      snapshot.area = previous.area;
      snapshot.valid_period_text = previous.valid_period_text;
    }

    if (temperature.status === 'fulfilled') snapshot.temperature_c = temperature.value.value;
    if (humidity.status === 'fulfilled') snapshot.humidity_percent = humidity.value.value;
    if (rainfall.status === 'fulfilled') snapshot.rainfall_mm = rainfall.value.value;
    if (windSpeed.status === 'fulfilled') snapshot.wind_speed_knots = windSpeed.value.value;
    if (windDirection.status === 'fulfilled') {
      snapshot.wind_direction_degrees = windDirection.value.value;
    }
    if (uv.status === 'fulfilled') snapshot.uv_index = uv.value.value;
    if (air.status === 'fulfilled') {
      snapshot.psi_twenty_four_hourly = air.value.psi;
      snapshot.pm25_one_hourly = air.value.pm25;
      snapshot.air_quality_region = air.value.region;
    }
    if (today.status === 'fulfilled') {
      snapshot.forecast_low_c = today.value.low;
      snapshot.forecast_high_c = today.value.high;
      snapshot.forecast_periods = today.value.periods;
    }
    if (days.status === 'fulfilled') snapshot.daily_forecast = days.value.days;

    return snapshot;
  }

  async fetchLatestForecastPayload(): Promise<ForecastPayload> {
    const payload = await this.fetchJson<ForecastPayload>(
      `${this.apiBaseUrl()}/v2/real-time/api/two-hr-forecast`
    );
    this.rememberAreas(payload);
    return payload;
  }

  // Every refresh already downloads the 2-hour forecast, whose area metadata is the area list.
  // Keeping it lets getForecastAreas() skip its own call, which under the keyless rate limit
  // could otherwise get HTTP 429 while stale locations are being refreshed.
  private rememberAreas(payload: ForecastPayload): void {
    if (payload.code !== undefined && payload.code !== 0) return;
    const areas = forecastAreasFromMetadata((payload.data ?? payload).area_metadata ?? []);
    if (areas.length > 0) this.lastAreas = { areas, at: this.now() };
  }

  /**
   * The forecast areas (name and centre point), from the 2-hour forecast's area metadata. Reuses
   * the list from any 2-hour forecast fetched in the last {@link FORECAST_AREA_REUSE_MS}.
   */
  async getForecastAreas(): Promise<ForecastArea[]> {
    if (this.lastAreas && this.now() - this.lastAreas.at < FORECAST_AREA_REUSE_MS) {
      return this.lastAreas.areas;
    }
    const payload = await this.fetchLatestForecastPayload();
    if (payload.code !== undefined && payload.code !== 0) {
      throw new WeatherProviderError(payload.errorMsg ?? 'Weather provider returned an error');
    }
    const areas = forecastAreasFromMetadata((payload.data ?? payload).area_metadata ?? []);
    if (areas.length === 0) {
      throw new WeatherProviderError('Forecast response has no areas');
    }
    return areas;
  }

  async fetchNearestReading(
    endpoint:
      | 'air-temperature'
      | 'relative-humidity'
      | 'rainfall'
      | 'wind-speed'
      | 'wind-direction',
    latitude: number,
    longitude: number
  ): Promise<{ value: number | null; timestamp: string | null }> {
    const payload = await this.fetchReadingPayload(endpoint);
    if (payload.code !== undefined && payload.code !== 0) {
      throw new WeatherProviderError(
        payload.errorMsg ?? `Weather provider returned an error for ${endpoint}`
      );
    }

    const stations = payload.data?.stations ?? [];
    const latestReading = payload.data?.readings?.[0];
    const values = latestReading?.data ?? [];
    if (stations.length === 0 || values.length === 0) {
      return { value: null, timestamp: latestReading?.timestamp ?? null };
    }

    const valueByStation = new Map(
      values
        .map((entry) => [entry.stationId, Number(entry.value)] as const)
        .filter((entry): entry is [string, number] => Boolean(entry[0]) && !Number.isNaN(entry[1]))
    );
    const station = nearestStation(stations, latitude, longitude, valueByStation);
    return {
      value: station ? (valueByStation.get(station.id) ?? null) : null,
      timestamp: latestReading?.timestamp ?? null,
    };
  }

  async fetchReadingPayload(endpoint: string): Promise<ReadingPayload> {
    return this.fetchJson(`${this.apiBaseUrl()}/v2/real-time/api/${endpoint}`);
  }

  async fetchUvIndex(): Promise<{ value: number | null; timestamp: string | null }> {
    const payload = await this.fetchJson<UvPayload>(`${this.apiBaseUrl()}/v2/real-time/api/uv`);
    if (payload.code !== undefined && payload.code !== 0) {
      throw new WeatherProviderError(
        payload.errorMsg ?? 'Weather provider returned an error for uv'
      );
    }

    const record = payload.data?.records?.[0];
    const latest = record?.index?.[0];
    return {
      value: numberOrNull(latest?.value),
      timestamp: record?.updatedTimestamp ?? latest?.hour ?? record?.timestamp ?? null,
    };
  }

  async fetchAirQuality(
    latitude: number,
    longitude: number
  ): Promise<{
    psi: number | null;
    pm25: number | null;
    region: string | null;
    timestamp: string | null;
  }> {
    // Fetch sequentially (keyless tier rate-limits bursts) and independently, so a failure in
    // one dataset still leaves the other available.
    const load = async (endpoint: 'psi' | 'pm25'): Promise<PsiPayload> => {
      const payload = await this.fetchJson<PsiPayload>(
        `${this.apiBaseUrl()}/v2/real-time/api/${endpoint}`
      );
      if (payload.code !== undefined && payload.code !== 0) {
        throw new WeatherProviderError(
          payload.errorMsg ?? 'Weather provider returned an air quality error'
        );
      }
      return payload;
    };
    const [psiResult, pm25Result] = [
      await load('psi').then(
        (value) => ({ ok: true, value }) as const,
        (error: unknown) => ({ ok: false, error }) as const
      ),
      await load('pm25').then(
        (value) => ({ ok: true, value }) as const,
        (error: unknown) => ({ ok: false, error }) as const
      ),
    ];
    if (!psiResult.ok && !pm25Result.ok) throw psiResult.error;

    const psiPayload = psiResult.ok ? psiResult.value : undefined;
    const pm25Payload = pm25Result.ok ? pm25Result.value : undefined;
    const regions = psiPayload?.data?.regionMetadata ?? pm25Payload?.data?.regionMetadata ?? [];
    const region = nearestRegionName(regions, latitude, longitude);
    const psiItem = psiPayload?.data?.items?.[0];
    const pm25Item = pm25Payload?.data?.items?.[0];
    return {
      psi: valueForRegion(psiItem?.readings?.psi_twenty_four_hourly, region),
      pm25: valueForRegion(pm25Item?.readings?.pm25_one_hourly, region),
      region,
      timestamp: latestTimestamp([
        psiItem?.updatedTimestamp ?? psiItem?.timestamp ?? null,
        pm25Item?.updatedTimestamp ?? pm25Item?.timestamp ?? null,
      ]),
    };
  }

  async fetchTwentyFourHourForecast(
    latitude: number,
    longitude: number
  ): Promise<{
    low: number | null;
    high: number | null;
    periods: ForecastPeriod[];
    timestamp: string | null;
  }> {
    const payload = await this.fetchJson<TwentyFourHourPayload>(
      `${this.apiBaseUrl()}/v2/real-time/api/twenty-four-hr-forecast`
    );
    if (payload.code !== undefined && payload.code !== 0) {
      throw new WeatherProviderError(
        payload.errorMsg ?? 'Weather provider returned a 24-hour forecast error'
      );
    }

    const record = payload.data?.records?.[0];
    const region = nearestRegionName(defaultRegions(), latitude, longitude) ?? 'central';
    return {
      low: numberOrNull(record?.general?.temperature?.low),
      high: numberOrNull(record?.general?.temperature?.high),
      periods: (record?.periods ?? [])
        .map((period) => ({
          label: period.timePeriod?.text ?? '',
          forecast: period.regions?.[region]?.text ?? period.regions?.central?.text ?? '',
        }))
        .filter((period) => period.label && period.forecast),
      timestamp: record?.updatedTimestamp ?? record?.timestamp ?? null,
    };
  }

  async fetchFourDayForecast(): Promise<{ days: DailyForecast[]; timestamp: string | null }> {
    const payload = await this.fetchJson<FourDayPayload>(
      `${this.legacyApiBaseUrl()}/v1/environment/4-day-weather-forecast`
    );
    const item = payload.items?.[0];
    return {
      days: (item?.forecasts ?? [])
        .map((forecast) => ({
          date: forecast.date ?? forecast.timestamp ?? '',
          forecast: forecast.forecast ?? '',
          temperature_low_c: numberOrNull(forecast.temperature?.low),
          temperature_high_c: numberOrNull(forecast.temperature?.high),
        }))
        .filter((forecast) => forecast.date && forecast.forecast),
      timestamp: item?.update_timestamp ?? item?.timestamp ?? null,
    };
  }

  private apiBaseUrl(): string {
    return this.options.baseUrl ?? 'https://api-open.data.gov.sg';
  }

  private legacyApiBaseUrl(): string {
    return 'https://api.data.gov.sg';
  }

  private async fetchJson<T>(url: string): Promise<T> {
    // Without an API key data.gov.sg allows 6 v2 calls per 10-second window, and one refresh
    // makes 10, so the later calls get HTTP 429 ("try again in 10 seconds"). Shorter waits
    // (the old 1 s/2 s/3 s) could all land inside the same window and leave fields empty, so
    // wait slightly longer than the window before each retry.
    const maxAttempts = 3;
    const waitMs = this.options.rateLimitWaitMs ?? 10_500;
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.fetchJsonOnce<T>(url);
      } catch (error) {
        if (!isRateLimitError(error) || attempt >= maxAttempts) throw error;
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
    }
  }

  private async fetchJsonOnce<T>(url: string): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.options.timeoutMs ?? 8000);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': this.options.userAgent ?? 'weather-starter/0.1 (educational project)',
          ...(this.options.apiKey ? { 'x-api-key': this.options.apiKey } : {}),
        },
      });

      if (!response.ok) {
        if (response.status === 429) {
          throw new WeatherProviderError('Weather provider rate limit reached (HTTP 429)');
        }
        if (response.status === 401 || response.status === 403) {
          throw new WeatherProviderError('Weather provider rejected request (check API key)');
        }
        throw new WeatherProviderError(`Weather provider returned HTTP ${response.status}`);
      }

      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof WeatherProviderError) throw error;
      throw new WeatherProviderError('Unable to reach weather provider');
    } finally {
      clearTimeout(timeout);
    }
  }

  snapshotFromPayload(
    payload: ForecastPayload,
    latitude: number,
    longitude: number
  ): WeatherSnapshot {
    if (payload.code !== undefined && payload.code !== 0) {
      throw new WeatherProviderError(payload.errorMsg ?? 'Weather provider returned an error');
    }

    const root = payload.data ?? payload;
    const areaMetadata = root.area_metadata ?? [];
    const items = root.items ?? [];
    if (items.length === 0) {
      throw new WeatherProviderError('Forecast response has no items');
    }

    const latestItem = items[0];
    const forecasts = latestItem.forecasts ?? [];
    if (forecasts.length === 0) {
      throw new WeatherProviderError('Forecast item has no area forecasts');
    }

    const forecastByArea = new Map(
      forecasts
        .filter((entry) => entry.area && entry.forecast)
        .map((entry) => [entry.area as string, entry.forecast as string])
    );

    const nearestArea =
      nearestForecastArea(forecastAreasFromMetadata(areaMetadata), latitude, longitude)?.name ??
      null;
    if (nearestArea && forecastByArea.has(nearestArea)) {
      return {
        condition: forecastByArea.get(nearestArea) as string,
        observed_at: latestItem.update_timestamp ?? latestItem.timestamp ?? '',
        source: 'api-open.data.gov.sg',
        area: nearestArea,
        valid_period_text: latestItem.valid_period?.text ?? null,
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
      };
    }

    const fallback = forecasts[0];
    return {
      condition: fallback.forecast ?? 'Unknown',
      observed_at: latestItem.update_timestamp ?? latestItem.timestamp ?? '',
      source: 'api-open.data.gov.sg',
      area: fallback.area ?? null,
      valid_period_text: latestItem.valid_period?.text ?? null,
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
    };
  }

  private emptyForecastSnapshot(): WeatherSnapshot {
    return {
      condition: 'Unavailable',
      observed_at: '',
      source: 'api-open.data.gov.sg',
      area: null,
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
    };
  }
}

function forecastAreasFromMetadata(areaMetadata: AreaMetadata[]): ForecastArea[] {
  return areaMetadata.flatMap((area) => {
    const latitude = Number(area.label_location?.latitude);
    const longitude = Number(area.label_location?.longitude);
    if (!area.name || Number.isNaN(latitude) || Number.isNaN(longitude)) return [];
    return [{ name: area.name, latitude, longitude }];
  });
}

/**
 * The area whose centre is nearest (squared distance in degrees). Shared by the weather snapshot
 * and `POST /api/areas/nearest`, so both always agree on the nearest area.
 */
export function nearestForecastArea(
  areas: ForecastArea[],
  latitude: number,
  longitude: number
): ForecastArea | null {
  let nearest: { area: ForecastArea; distance: number } | null = null;

  for (const area of areas) {
    const distance = (area.latitude - latitude) ** 2 + (area.longitude - longitude) ** 2;
    if (!nearest || distance < nearest.distance) {
      nearest = { area, distance };
    }
  }

  return nearest?.area ?? null;
}

function nearestRegionName(
  regions: RegionMetadata[],
  latitude: number,
  longitude: number
): string | null {
  let nearest: { name: string; distance: number } | null = null;

  for (const region of regions) {
    const lat = Number(region.labelLocation?.latitude);
    const lon = Number(region.labelLocation?.longitude);
    if (!region.name || Number.isNaN(lat) || Number.isNaN(lon)) continue;

    const distance = (lat - latitude) ** 2 + (lon - longitude) ** 2;
    if (!nearest || distance < nearest.distance) {
      nearest = { name: region.name, distance };
    }
  }

  return nearest?.name ?? null;
}

function nearestStation(
  stations: WeatherStation[],
  latitude: number,
  longitude: number,
  valueByStation: Map<string, number>
): { id: string; distance: number } | null {
  let nearest: { id: string; distance: number } | null = null;

  for (const station of stations) {
    const lat = Number(station.location?.latitude);
    const lon = Number(station.location?.longitude);
    if (!station.id || Number.isNaN(lat) || Number.isNaN(lon) || !valueByStation.has(station.id))
      continue;

    const distance = (lat - latitude) ** 2 + (lon - longitude) ** 2;
    if (!nearest || distance < nearest.distance) {
      nearest = { id: station.id, distance };
    }
  }

  return nearest;
}

function latestTimestamp(timestamps: Array<string | null>): string | null {
  return (
    timestamps
      .filter((timestamp): timestamp is string => Boolean(timestamp))
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] ?? null
  );
}

function numberOrNull(value: number | string | undefined): number | null {
  const number = Number(value);
  return Number.isNaN(number) ? null : number;
}

function valueForRegion(
  values: Record<string, number | string> | undefined,
  region: string | null
): number | null {
  if (!values || !region) return null;
  return numberOrNull(values[region]);
}

function defaultRegions(): RegionMetadata[] {
  return [
    { name: 'west', labelLocation: { latitude: 1.35735, longitude: 103.7 } },
    { name: 'north', labelLocation: { latitude: 1.41803, longitude: 103.82 } },
    { name: 'central', labelLocation: { latitude: 1.35735, longitude: 103.82 } },
    { name: 'south', labelLocation: { latitude: 1.29587, longitude: 103.82 } },
    { name: 'east', labelLocation: { latitude: 1.35735, longitude: 103.94 } },
  ];
}

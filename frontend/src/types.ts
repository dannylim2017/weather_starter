import type { ReactNode } from 'react';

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
  condition: string | null;
  observed_at: string | null;
  source: string | null;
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

export interface Location {
  id: number;
  latitude: number;
  longitude: number;
  created_at: string;
  weather: WeatherSnapshot;
  /** Set on create when the location was saved but its weather could not be fetched. */
  weather_error?: string;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export type CreateLocationPayload = Coordinates;

/** A 2-hour-forecast area and its centre point, from `POST /api/areas/nearest`. */
export interface NearestArea extends Coordinates {
  name: string;
}

/** A Singapore forecast area: its name and centre point, as `GET /api/areas` returns it. */
export type ForecastArea = NearestArea;

export interface StoreValue {
  locations: Location[];
  selectedId: number | null;
  isAdding: boolean;
  isLoading: boolean;
  refreshingId: number | null;
  error: unknown;
  clearError: () => void;
  select: (id: number | null) => void;
  setAdding: (isAdding: boolean) => void;
  /**
   * Picks an area in the add form: selects the saved location for it (matched by name, or a 409
   * on add) with a note, or adds the area's centre point. Rejects on any other failure.
   */
  pickArea: (area: ForecastArea) => Promise<void>;
  /** The forecast areas for the add form; null until loaded (fetched when the form first opens). */
  areas: ForecastArea[] | null;
  /** Why the area list could not load, if it failed. */
  areasError: unknown;
  /** Fetches the area list unless it is already loaded or loading. */
  loadAreas: () => void;
  /** True while "Use my location" is running. */
  isLocating: boolean;
  /** A short neutral note (e.g. "Bishan is already in your list"); clears itself. */
  notice: string | null;
  addMyLocation: () => Promise<void>;
  refresh: (id: number) => Promise<void>;
  remove: (id: number) => Promise<void>;
}

export interface ProviderProps {
  children: ReactNode;
}

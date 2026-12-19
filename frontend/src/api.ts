import type {
  Coordinates,
  CreateLocationPayload,
  ForecastArea,
  Location,
  NearestArea,
} from './types';

const API_BASE = '/api';

// Hidden Code: Fox

interface LocationsResponse {
  locations: Location[];
}

interface ApiErrorBody {
  detail?: string;
}

/** A failed API call; `status` is the HTTP status, so callers can tell a 409 from a 422. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  if (!response.ok) {
    const error = (await response.json().catch(() => ({}))) as ApiErrorBody;
    throw new ApiError(error.detail || 'Request failed', response.status);
  }
  if (response.status === 204) return null as T;
  return (await response.json()) as T;
}

export const listLocations = () => request<LocationsResponse>('/locations');

export const createLocation = (payload: CreateLocationPayload) =>
  request<Location>('/locations', { method: 'POST', body: JSON.stringify(payload) });

/** Every forecast area's name and centre point (served from the backend's 24-hour cache). */
export const listAreas = () => request<ForecastArea[]>('/areas');

/** The nearest forecast area's name and centre point. POST keeps the position out of URL logs. */
export const findNearestArea = (position: Coordinates) =>
  request<NearestArea>('/areas/nearest', { method: 'POST', body: JSON.stringify(position) });

export const refreshLocation = (id: number) =>
  request<Location>(`/locations/${id}/refresh`, { method: 'POST' });

export const deleteLocation = (id: number) =>
  request<null>(`/locations/${id}`, { method: 'DELETE' });

export function logInteraction(event: string, metadata: object = {}) {
  const page = typeof window === 'undefined' ? undefined : window.location.pathname;
  void fetch(`${API_BASE}/logs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event, metadata, page }),
    keepalive: true,
  }).catch(() => {});
}

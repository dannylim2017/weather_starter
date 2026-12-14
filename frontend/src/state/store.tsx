import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  listLocations,
  createLocation,
  refreshLocation,
  deleteLocation,
  logInteraction,
} from '../api';
import type { CreateLocationPayload, Location, ProviderProps, StoreValue } from '../types';
import { isStale } from '../weatherAge';

type RefreshTrigger = 'manual' | 'auto';

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: ProviderProps) {
  const [locations, setLocations] = useState<Location[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshingId, setRefreshingId] = useState<number | null>(null);
  const [error, setError] = useState<unknown>(null);

  // `keepError` stops a successful reload from wiping an error that is still on screen, e.g. one
  // location's failed automatic refresh while later locations are still being refreshed.
  const load = useCallback(async (keepError = false): Promise<Location[]> => {
    try {
      const data = await listLocations();
      setLocations(data.locations);
      if (!keepError) setError(null);
      return data.locations;
    } catch (err) {
      setError(err);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  const runRefresh = useCallback(
    async (id: number, trigger: RefreshTrigger) => {
      setRefreshingId(id);
      if (trigger === 'manual') setError(null);
      logInteraction(
        trigger === 'manual' ? 'location_refresh_clicked' : 'location_auto_refresh_started',
        { locationId: id },
      );
      try {
        await refreshLocation(id);
        await load(trigger === 'auto');
        logInteraction('location_refreshed', { locationId: id, trigger });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        setError(
          trigger === 'auto'
            ? new Error(`Showing saved weather; it could not be updated: ${message}`)
            : err,
        );
        logInteraction('location_refresh_failed', { locationId: id, trigger, error: message });
      } finally {
        setRefreshingId(null);
      }
    },
    [load],
  );

  useEffect(() => {
    // StrictMode runs this effect twice in dev; the flag stops the first run from also refreshing.
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load-on-mount syncs API → React state
    load().then(async (next) => {
      if (cancelled) return;
      if (next.length > 0) setSelectedId((current) => current ?? next[0].id);
      // One at a time: each refresh makes ~10 calls to NEA, whose keyless tier rate-limits bursts.
      for (const location of next) {
        if (cancelled) return;
        if (isStale(location.weather.observed_at)) await runRefresh(location.id, 'auto');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [load, runRefresh]);

  const effectiveSelectedId = (() => {
    if (locations.length === 0) return null;
    return locations.some((l) => l.id === selectedId) ? selectedId : locations[0].id;
  })();

  const create = useCallback(
    async (payload: CreateLocationPayload) => {
      setError(null);
      logInteraction('location_create_submitted', payload);
      try {
        const created = await createLocation(payload);
        const next = await load();
        const targetId = created?.id ?? next[next.length - 1]?.id;
        if (targetId) setSelectedId(targetId);
        setIsAdding(false);
        if (created?.weather_error) {
          setError(
            new Error(`Location added, but weather could not load: ${created.weather_error}`),
          );
        }
        logInteraction('location_created', {
          locationId: targetId,
          latitude: created.latitude,
          longitude: created.longitude,
        });
      } catch (err) {
        setError(err);
        logInteraction('location_create_failed', {
          latitude: payload.latitude,
          longitude: payload.longitude,
          error: err instanceof Error ? err.message : 'Unknown error',
        });
        throw err;
      }
    },
    [load],
  );

  const refresh = useCallback((id: number) => runRefresh(id, 'manual'), [runRefresh]);

  const remove = useCallback(
    async (id: number) => {
      setError(null);
      logInteraction('location_delete_clicked', { locationId: id });
      try {
        await deleteLocation(id);
        await load();
        logInteraction('location_deleted', { locationId: id });
      } catch (err) {
        setError(err);
        logInteraction('location_delete_failed', {
          locationId: id,
          error: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    },
    [load],
  );

  const value: StoreValue = {
    locations,
    selectedId: effectiveSelectedId,
    isAdding,
    isLoading,
    refreshingId,
    error,
    clearError: () => setError(null),
    select: setSelectedId,
    setAdding: (nextIsAdding) => {
      setIsAdding(nextIsAdding);
      if (nextIsAdding) logInteraction('location_form_opened');
    },
    create,
    refresh,
    remove,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

export function useSelectedLocation(): Location | null {
  const { locations, selectedId } = useStore();
  return locations.find((l) => l.id === selectedId) ?? null;
}

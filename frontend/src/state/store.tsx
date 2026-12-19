import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  listLocations,
  listAreas,
  createLocation,
  findNearestArea,
  refreshLocation,
  deleteLocation,
  logInteraction,
  ApiError,
} from '../api';
import { pickOutcome } from '../areaPicker';
import {
  addMyLocation as runAddMyLocation,
  alreadySavedMessage,
  browserPosition,
} from '../myLocation';
import type { ForecastArea, Location, ProviderProps, StoreValue } from '../types';
import { isStale } from '../weatherAge';

type RefreshTrigger = 'manual' | 'auto';

const NOTICE_MS = 5000;

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: ProviderProps) {
  const [locations, setLocations] = useState<Location[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshingId, setRefreshingId] = useState<number | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [areas, setAreas] = useState<ForecastArea[] | null>(null);
  const [areasError, setAreasError] = useState<unknown>(null);
  const areasRequest = useRef<Promise<void> | null>(null);

  // Fetched on the first open of the add form and kept for the page session, so people who never
  // open the form spend nothing on it, and reopening it is instant.
  const loadAreas = useCallback(() => {
    if (areas || areasRequest.current) return;
    setAreasError(null);
    areasRequest.current = listAreas()
      .then(setAreas, setAreasError)
      .finally(() => {
        areasRequest.current = null;
      });
  }, [areas]);

  // The neutral note clears itself after a few seconds, or on the user's next action.
  const clearNotice = useCallback(() => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = null;
    setNotice(null);
  }, []);
  const showNotice = useCallback(
    (message: string) => {
      clearNotice();
      setNotice(message);
      noticeTimer.current = setTimeout(() => setNotice(null), NOTICE_MS);
    },
    [clearNotice]
  );
  useEffect(() => clearNotice, [clearNotice]);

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
        { locationId: id }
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
            : err
        );
        logInteraction('location_refresh_failed', { locationId: id, trigger, error: message });
      } finally {
        setRefreshingId(null);
      }
    },
    [load]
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

  // Selects the location that already stands for an area, closes the form and says so.
  // `match` says how it was found: by area name, or by a 409 on add (a location at that point).
  const showExisting = useCallback(
    (location: Location | null, area: ForecastArea, match: 'name' | 'conflict') => {
      if (location) setSelectedId(location.id);
      setIsAdding(false);
      showNotice(alreadySavedMessage(area.name));
      logInteraction('location_picker_existing', {
        area: area.name,
        locationId: location?.id,
        match,
      });
    },
    [showNotice]
  );

  // Picking an area from the add form: a saved area (matched by name) is selected, any other is
  // added at its centre point through the unchanged create-location API.
  const pickArea = useCallback(
    async (area: ForecastArea) => {
      clearNotice();
      setError(null);
      const outcome = pickOutcome(area, locations);
      if (outcome.kind === 'already_saved') {
        showExisting(outcome.location, area, 'name');
        return;
      }

      const payload = { latitude: area.latitude, longitude: area.longitude };
      // The coordinates are the area's centre, not anyone's position, so they can be logged.
      const source = { source: 'picker', area: area.name };
      logInteraction('location_create_submitted', { ...payload, ...source });
      try {
        const created = await createLocation(payload);
        const next = await load();
        const targetId = created?.id ?? next[next.length - 1]?.id;
        if (targetId) setSelectedId(targetId);
        setIsAdding(false);
        if (created?.weather_error) {
          setError(
            new Error(`Location added, but weather could not load: ${created.weather_error}`)
          );
        }
        logInteraction('location_created', {
          locationId: targetId,
          latitude: created.latitude,
          longitude: created.longitude,
          ...source,
        });
      } catch (err) {
        logInteraction('location_create_failed', {
          latitude: payload.latitude,
          longitude: payload.longitude,
          ...source,
          error: err instanceof Error ? err.message : 'Unknown error',
        });
        // 409: a location already sits at this exact point (e.g. one whose area name is empty),
        // so treat it as already saved, as "Use my location" does (docs/DECISIONS.md #12).
        if (err instanceof ApiError && err.status === 409) {
          const next = await load();
          const existing =
            next.find((l) => l.latitude === area.latitude && l.longitude === area.longitude) ??
            null;
          showExisting(existing, area, 'conflict');
          return;
        }
        setError(err);
        throw err;
      }
    },
    [locations, load, clearNotice, showExisting]
  );

  // Activity events carry only the outcome and the area name, never coordinates.
  const addMyLocation = useCallback(async () => {
    if (isLocating) return;
    clearNotice();
    setError(null);
    setIsLocating(true);
    logInteraction('location_locate_clicked');
    try {
      const outcome = await runAddMyLocation({
        getPosition: browserPosition,
        findNearestArea,
        savedLocations: locations,
        addLocation: createLocation,
      });
      const area = 'area' in outcome ? outcome.area : null;

      if (outcome.kind === 'added') {
        await load();
        setSelectedId(outcome.location.id);
        setIsAdding(false);
        if (outcome.location.weather_error) {
          setError(
            new Error(
              `Location added, but weather could not load: ${outcome.location.weather_error}`
            )
          );
        }
      } else if (outcome.kind === 'already_saved') {
        let target = outcome.location;
        if (!target && area) {
          const next = await load();
          target =
            next.find((l) => l.latitude === area.latitude && l.longitude === area.longitude) ??
            null;
        }
        if (target) setSelectedId(target.id);
        showNotice(outcome.message);
      } else {
        setError(new Error(outcome.message));
      }
      logInteraction('location_locate_finished', { outcome: outcome.kind, area: area?.name });
    } finally {
      setIsLocating(false);
    }
  }, [isLocating, locations, load, clearNotice, showNotice]);

  const refresh = useCallback(
    (id: number) => {
      clearNotice();
      return runRefresh(id, 'manual');
    },
    [runRefresh, clearNotice]
  );

  const remove = useCallback(
    async (id: number) => {
      clearNotice();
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
    [load, clearNotice]
  );

  const value: StoreValue = {
    locations,
    selectedId: effectiveSelectedId,
    isAdding,
    isLoading,
    refreshingId,
    error,
    clearError: () => setError(null),
    select: (id) => {
      clearNotice();
      setSelectedId(id);
    },
    setAdding: (nextIsAdding) => {
      clearNotice();
      setIsAdding(nextIsAdding);
      if (nextIsAdding) {
        loadAreas();
        logInteraction('location_form_opened');
      }
    },
    pickArea,
    areas,
    areasError,
    loadAreas,
    isLocating,
    notice,
    addMyLocation,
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

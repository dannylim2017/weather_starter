import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store';
import { filterAreas, savedAreaNames } from '../areaPicker';
import type { ForecastArea } from '../types';
import { canUseGeolocation, MESSAGES } from '../myLocation';
import { LocationIcon, PlusIcon } from './icons';

/** Same classes as "Add Location", so every theme restyles it the same way. */
function UseMyLocationButton() {
  const { isLocating, addMyLocation } = useStore();
  const available = canUseGeolocation();
  const tooltip = available ? undefined : MESSAGES.insecure;

  return (
    // A disabled button gets no mouse events in some browsers, so the wrapper carries the tooltip too.
    <span title={tooltip} className="flex shrink-0">
      <button
        type="button"
        onClick={() => void addMyLocation()}
        disabled={!available || isLocating}
        title={tooltip}
        aria-busy={isLocating}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.07] px-3 py-2.5 text-sm font-medium text-white/85 backdrop-blur-xl hover:bg-white/[0.12] whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
      >
        <LocationIcon className="h-4 w-4" />
        <span>{isLocating ? 'Locating…' : 'Use my location'}</span>
      </button>
    </span>
  );
}

const FIELD_CLASSES =
  'min-w-0 rounded-md border border-white/15 bg-white/10 px-2 py-1.5 text-sm text-white placeholder:text-white/40 disabled:cursor-not-allowed';

/** The open form. Its own component, so the search text and errors reset each time it opens. */
function AreaPickerForm() {
  const { setAdding, pickArea, areas, areasError, locations } = useStore();
  const [query, setQuery] = useState('');
  // The area being added, while its request runs.
  const [adding, setAddingArea] = useState<ForecastArea | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus the search box on open, or as soon as the list arrives (it is disabled until then).
  useEffect(() => {
    if (areas) inputRef.current?.focus();
  }, [areas]);

  const matches = areas ? filterAreas(areas, query) : [];
  const saved = savedAreaNames(locations);

  const cancel = () => setAdding(false);

  // A saved area selects its location; any other is added at its centre point.
  const pick = async (area: ForecastArea) => {
    if (adding) return;
    setAddingArea(area);
    setSubmitError(null);
    try {
      await pickArea(area);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not add location');
    } finally {
      setAddingArea(null);
    }
  };

  const loadError =
    areasError === null || areasError === undefined
      ? null
      : areasError instanceof Error
        ? areasError.message
        : 'Could not load the area list';

  return (
    <div className="grid gap-2.5 rounded-2xl border border-white/15 bg-white/[0.1] p-3 backdrop-blur-xl">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/60">
        New area
      </p>
      <label className="grid min-w-0 gap-1">
        <span className="text-[11px] text-white/60">Area</span>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={areas ? 'Search areas…' : 'Loading areas…'}
          disabled={!areas || adding !== null}
          autoComplete="off"
          spellCheck={false}
          className={FIELD_CLASSES}
        />
      </label>
      {loadError && (
        <p className="rounded-md border border-red-300/30 bg-red-500/15 px-2.5 py-1.5 text-xs text-red-100">
          {loadError}
        </p>
      )}
      {areas && (
        <ul
          aria-label="Areas"
          className="max-h-64 overflow-y-auto rounded-md border border-white/15 bg-white/10 py-1"
        >
          {matches.length === 0 ? (
            <li className="px-2.5 py-1.5 text-sm text-white/60">
              {`No areas match '${query.trim()}'`}
            </li>
          ) : (
            matches.map((area) => (
              <li key={area.name}>
                <button
                  type="button"
                  onClick={() => void pick(area)}
                  disabled={adding !== null}
                  className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-sm text-white/85 hover:bg-white/[0.12] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="min-w-0 truncate">{area.name}</span>
                  {saved.has(area.name) && (
                    <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/50">
                      Saved
                    </span>
                  )}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
      <div className="flex items-center justify-between gap-2">
        <p role="status" className="px-1 text-xs text-white/60">
          {adding ? `Adding ${adding.name}…` : ''}
        </p>
        <button
          type="button"
          onClick={cancel}
          className="rounded-md px-2.5 py-1.5 text-xs font-medium text-white/70 hover:text-white"
        >
          Cancel
        </button>
      </div>
      {submitError && (
        <p className="rounded-md border border-red-300/30 bg-red-500/15 px-2.5 py-1.5 text-xs text-red-100">
          {submitError}
        </p>
      )}
    </div>
  );
}

export function AddLocationForm() {
  const { isAdding, setAdding, notice } = useStore();

  if (!isAdding) {
    return (
      <div className="grid gap-1.5">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.07] px-3 py-2.5 text-sm font-medium text-white/85 backdrop-blur-xl hover:bg-white/[0.12]"
          >
            <PlusIcon />
            <span>Add Location</span>
          </button>
          <UseMyLocationButton />
        </div>
        {notice && (
          <p role="status" className="px-1 text-[11px] text-white/60">
            {notice}
          </p>
        )}
      </div>
    );
  }

  return <AreaPickerForm />;
}

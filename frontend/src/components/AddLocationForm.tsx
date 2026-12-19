import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useStore } from '../state/store';
import { ApiError } from '../api';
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
  const { setAdding, pickArea, areas, areasError, loadAreas, locations } = useStore();
  const [query, setQuery] = useState('');
  // Index of the highlighted option in `matches` (the WAI-ARIA combobox "active descendant").
  const [active, setActive] = useState(0);
  // The chosen area, waiting for OK; choosing closes the list, typing reopens it.
  const [selected, setSelected] = useState<ForecastArea | null>(null);
  // The area being added, while its request runs.
  const [adding, setAddingArea] = useState<ForecastArea | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const optionId = (index: number) => `${listId}-option-${index}`;

  const matches = areas ? filterAreas(areas, query) : [];
  const saved = savedAreaNames(locations);
  // The list can shrink under the highlight (e.g. a location is deleted), so keep it in range.
  const activeIndex = Math.min(active, matches.length - 1);
  const expanded = !selected && matches.length > 0;

  // Focus the search box on open, as soon as the list arrives, and again after a failed add (it
  // is disabled while loading and while adding).
  useEffect(() => {
    if (areas && !adding) inputRef.current?.focus();
  }, [areas, adding]);

  // After a choice the box holds the area's name; select it, so typing starts a new search
  // instead of appending to the name.
  useEffect(() => {
    if (selected) inputRef.current?.select();
  }, [selected]);

  // The search box is disabled when the list fails to load, so offer the keyboard "Try again".
  const listFailed = areasError !== null && areasError !== undefined;
  useEffect(() => {
    if (listFailed) retryRef.current?.focus();
  }, [listFailed]);

  // Keep the highlighted option visible when the arrow keys move past the scrolled part.
  useEffect(() => {
    if (activeIndex < 0) return;
    listRef.current
      ?.querySelector(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const cancel = () => setAdding(false);

  const search = (text: string) => {
    setQuery(text);
    setActive(0);
    setSelected(null);
  };

  // Choosing an area only selects it: the list closes and OK confirms.
  const choose = (area: ForecastArea) => {
    if (adding) return;
    setSelected(area);
    setQuery(area.name);
    setSubmitError(null);
  };

  // Back from a choice to the full list, with the chosen area highlighted.
  const reopen = () => {
    const index = areas ? filterAreas(areas, '').findIndex((a) => a.name === selected?.name) : 0;
    search('');
    setActive(Math.max(index, 0));
  };

  // A saved area selects its location; any other is added at its centre point.
  const confirm = async () => {
    const area = selected;
    if (!area || adding) return;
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

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (selected) reopen();
        else setActive(Math.min(activeIndex + 1, matches.length - 1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (selected) reopen();
        else setActive(Math.max(activeIndex - 1, 0));
        break;
      case 'Enter':
        event.preventDefault();
        if (selected) void confirm();
        else if (activeIndex >= 0) choose(matches[activeIndex]);
        break;
      case 'Escape':
        event.preventDefault();
        if (selected) reopen();
        else if (query) search('');
        else cancel();
        break;
    }
  };

  // The server's message (e.g. the provider's, with a 502); a network failure's own message
  // ("Failed to fetch") means nothing to users, so it gets a plain one.
  const loadError =
    areasError === null || areasError === undefined
      ? null
      : areasError instanceof ApiError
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
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-activedescendant={expanded ? optionId(activeIndex) : undefined}
          value={query}
          onChange={(e) => search(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={
            adding
              ? `Adding ${adding.name}…`
              : areas
                ? 'Search areas…'
                : loadError
                  ? 'Area list unavailable'
                  : 'Loading areas…'
          }
          disabled={!areas || adding !== null}
          autoComplete="off"
          spellCheck={false}
          className={FIELD_CLASSES}
        />
      </label>
      {loadError && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-red-300/30 bg-red-500/15 px-2.5 py-1.5 text-xs text-red-100">
          <p className="min-w-0">{loadError}</p>
          <button
            ref={retryRef}
            type="button"
            onClick={loadAreas}
            className="shrink-0 rounded px-1.5 py-0.5 font-semibold text-red-100 underline underline-offset-2 hover:no-underline"
          >
            Try again
          </button>
        </div>
      )}
      {areas && !selected && matches.length === 0 && (
        <p className="rounded-md border border-white/15 bg-white/10 px-2.5 py-1.5 text-sm text-white/60">
          {`No areas match '${query.trim()}'`}
        </p>
      )}
      {/* Always rendered once loaded, so aria-controls points at an element even when empty. */}
      {areas && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Areas"
          hidden={!expanded}
          className="max-h-64 overflow-y-auto rounded-md border border-white/15 bg-white/10 py-1"
        >
          {matches.map((area, index) => {
            const isSaved = saved.has(area.name);
            const isActive = index === activeIndex;
            return (
              <li
                key={area.name}
                id={optionId(index)}
                data-index={index}
                role="option"
                aria-selected={isActive}
                aria-disabled={adding !== null}
                aria-label={isSaved ? `${area.name} (saved)` : area.name}
                // Keep focus in the search box, so the keyboard keeps working after a click.
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(area)}
                className={`flex cursor-pointer items-center justify-between gap-2 px-2.5 py-1.5 text-sm text-white/85 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 ${
                  isActive ? 'bg-white/[0.14]' : ''
                }`}
              >
                <span className="min-w-0 truncate">{area.name}</span>
                {isSaved && (
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/50"
                  >
                    Saved
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex items-center justify-between gap-2">
        <p role="status" className="min-w-0 px-1 text-xs text-white/60">
          {adding
            ? `Adding ${adding.name}…`
            : selected
              ? saved.has(selected.name)
                ? `${selected.name} is already in your list. OK opens it.`
                : `Add ${selected.name}?`
              : ''}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={cancel}
            className="rounded-md px-2.5 py-1.5 text-xs font-medium text-white/70 hover:text-white"
          >
            Cancel
          </button>
          {selected && (
            <button
              type="button"
              onClick={() => void confirm()}
              disabled={adding !== null}
              className="rounded-md bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {adding ? 'Adding…' : 'OK'}
            </button>
          )}
        </div>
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
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const wasAdding = useRef(isAdding);

  // Closing the form removes the focused search box, which would drop focus onto the page; give
  // it back to "Add Location" so keyboard users carry on from where they were.
  useEffect(() => {
    const focusLost = !document.activeElement || document.activeElement === document.body;
    if (wasAdding.current && !isAdding && focusLost) addButtonRef.current?.focus();
    wasAdding.current = isAdding;
  }, [isAdding]);

  if (!isAdding) {
    return (
      <div className="grid gap-1.5">
        <div className="flex gap-2">
          <button
            ref={addButtonRef}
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

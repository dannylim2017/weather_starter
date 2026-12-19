import { useStore, useSelectedLocation } from '../state/store';
import { LocationIcon, RefreshIcon } from './icons';
import { HourlyStrip } from './HourlyStrip';
import { MapCard } from './MapCard';
import { TenDayForecast } from './TenDayForecast';
import { TileGrid } from './Tiles';
import { formatObservedAt, formatTemperature } from './format';

export function Hero() {
  const { locations, refresh, refreshingId, error, clearError } = useStore();
  const errorMessage =
    error instanceof Error ? error.message : error ? 'Something went wrong' : null;
  const selected = useSelectedLocation();

  const errorBanner = errorMessage && (
    <div
      role="alert"
      className="flex items-start justify-between gap-3 rounded-2xl border border-red-300/30 bg-red-500/15 px-4 py-3 text-sm text-red-100 backdrop-blur-xl"
    >
      <span>{errorMessage}</span>
      <button
        type="button"
        onClick={clearError}
        aria-label="Dismiss error"
        className="text-red-100/70 hover:text-red-50"
      >
        ×
      </button>
    </div>
  );

  if (!selected) {
    // The banner shows here too, e.g. "Use my location" failing before any location exists.
    return (
      <main className="flex flex-1 flex-col p-10">
        <div className="flex flex-1 items-center justify-center">
          <div className="text-center">
            <p className="text-2xl font-light text-white/85">Select a location</p>
            <p className="mt-2 text-sm text-white/60">
              Add a Singapore area from the sidebar to see its weather.
            </p>
            {errorBanner && <div className="mx-auto mt-6 max-w-md text-left">{errorBanner}</div>}
          </div>
        </div>
      </main>
    );
  }

  const isHome = locations[0]?.id === selected.id;
  const area =
    selected.weather?.area || `${selected.latitude.toFixed(3)}, ${selected.longitude.toFixed(3)}`;
  const condition = selected.weather?.condition || 'Conditions unavailable';
  const observed = formatObservedAt(selected.weather?.observed_at);
  const validPeriod = selected.weather?.valid_period_text;
  const source = selected.weather?.source;
  const isRefreshing = refreshingId === selected.id;
  const temperature = formatTemperature(selected.weather?.temperature_c);
  const high = formatTemperature(selected.weather?.forecast_high_c);
  const low = formatTemperature(selected.weather?.forecast_low_c);

  return (
    <main className="min-w-0 flex-1 sm:overflow-y-auto">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 p-6 lg:p-8">
        {/* Below lg the fixed Theme selector (top right) can sit over the centred header, so start
            it lower; up to 60px tall in High Contrast. */}
        <header className="flex flex-col items-center pt-12 pb-2 text-center lg:pt-6">
          {isHome && (
            <div className="mb-2 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70">
              <LocationIcon className="h-3 w-3" />
              <span>Home</span>
            </div>
          )}
          <h1 className="text-4xl font-light leading-tight text-white">{area}</h1>
          <div className="mt-2 text-[6.5rem] font-extralight leading-none tracking-tight text-white">
            {temperature}
          </div>
          <div className="mt-1 text-lg text-white/90">{condition}</div>
          <div className="mt-1 text-sm text-white/70 tabular-nums">
            H:{high} L:{low}
          </div>
          {observed && <div className="mt-3 text-xs text-white/55">Updated {observed}</div>}
        </header>

        {errorBanner}

        {validPeriod && (
          <p className="px-2 pb-1 text-center text-xs text-white/65">{validPeriod}</p>
        )}

        <HourlyStrip periods={selected.weather?.forecast_periods} />
        <TenDayForecast weather={selected.weather} />
        <MapCard />
        <TileGrid weather={selected.weather} />

        <footer className="mt-2 flex flex-col items-center gap-3 pb-8 text-xs text-white/55">
          <button
            type="button"
            onClick={() => void refresh(selected.id)}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-white/85 backdrop-blur-xl hover:bg-white/[0.14] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshIcon className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>
          <p>
            Weather for {area}
            {source ? ` · ${source}` : ''}
          </p>
        </footer>
      </div>
    </main>
  );
}

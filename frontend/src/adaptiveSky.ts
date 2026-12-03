import { useEffect } from 'react';
import { useSelectedLocation } from './state/store';
import { weatherKind } from './components/WeatherIcon';

export type Sky = 'day-fair' | 'day-cloud' | 'rain' | 'storm' | 'night';

/** Hour of day (0-23) in Singapore, regardless of the browser's time zone. */
function singaporeHour(now: Date): number {
  const hour = new Intl.DateTimeFormat('en-GB', {
    hour: 'numeric',
    hour12: false,
    timeZone: 'Asia/Singapore',
  }).format(now);
  return Number(hour) % 24;
}

/** Night is 19:00-06:59 in Singapore, or when the forecast text says so. */
export function isNight(condition: string | null | undefined, now: Date = new Date()): boolean {
  if (/\(night\)/i.test(condition ?? '')) return true;
  if (/\(day\)/i.test(condition ?? '')) return false;
  const hour = singaporeHour(now);
  return hour >= 19 || hour < 7;
}

/** Picks the sky for the Adaptive Weather theme from a condition string and the time. */
export function skyFor(condition: string | null | undefined, now: Date = new Date()): Sky {
  const kind = weatherKind(condition);
  if (kind === 'thunder') return 'storm';
  if (kind === 'rain') return 'rain';
  if (isNight(condition, now)) return 'night';
  return kind === 'fair' ? 'day-fair' : 'day-cloud';
}

/**
 * Keeps `data-sky` on <html> in step with the selected location while the Adaptive Weather
 * theme is active. Read-only: it never changes app data. Re-checks every minute so the sky
 * follows the clock without a reload.
 */
export function useAdaptiveSky(active: boolean): void {
  const selected = useSelectedLocation();
  const condition = selected?.weather?.condition;

  useEffect(() => {
    const root = document.documentElement;
    if (!active) {
      delete root.dataset.sky;
      return;
    }
    const apply = () => {
      root.dataset.sky = skyFor(condition);
    };
    apply();
    const timer = window.setInterval(apply, 60_000);
    return () => {
      window.clearInterval(timer);
      delete root.dataset.sky;
    };
  }, [active, condition]);
}

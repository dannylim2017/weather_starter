import { CloudIcon, SunIcon } from './icons';

export type WeatherKind = 'thunder' | 'rain' | 'fair' | 'cloud';

// Maps NEA forecast text (e.g. "Thundery Showers", "Partly Cloudy (Day)") to an icon kind.
export function weatherKind(forecast: string | null | undefined): WeatherKind {
  const text = (forecast ?? '').toLowerCase();
  if (text.includes('thunder')) return 'thunder';
  if (/shower|rain|drizzle/.test(text)) return 'rain';
  if (/fair|sunny|clear/.test(text)) return 'fair';
  return 'cloud';
}

interface WeatherIconProps {
  forecast: string | null | undefined;
  className?: string;
}

const cloudPath = 'M7 15h10a4 4 0 0 0 .8-7.92A6 6 0 0 0 6.1 8.4 3.5 3.5 0 0 0 7 15Z';

export function WeatherIcon({ forecast, className = 'h-5 w-5' }: WeatherIconProps) {
  const kind = weatherKind(forecast);
  if (kind === 'fair') return <SunIcon className={`${className} text-amber-300`} />;
  if (kind === 'cloud') return <CloudIcon className={`${className} text-white/80`} />;

  return (
    <svg
      viewBox="0 0 24 24"
      className={`${className} ${kind === 'thunder' ? 'text-amber-200' : 'text-sky-200'}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={kind === 'thunder' ? 'Thunderstorms' : 'Rain'}
    >
      <path d={cloudPath} />
      {kind === 'thunder' ? (
        <path d="M12.5 15.5 10 19.5h3.5L11 23" />
      ) : (
        <path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3" />
      )}
    </svg>
  );
}

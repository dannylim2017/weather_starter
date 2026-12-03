export function formatTemperature(value: number | null | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? `${Math.round(value)}°` : '--°';
}

/**
 * Formats when a reading was observed: just the time if it is from today ("2:06 PM"), otherwise
 * with the date too ("16 Nov, 2:06 PM"), and the year if it is from another year, so old saved
 * data never passes for current.
 */
export function formatObservedAt(
  iso: string | null | undefined,
  now: Date = new Date(),
): string | null {
  if (!iso) return null;
  const observed = new Date(iso);
  if (Number.isNaN(observed.getTime())) return null;

  const time: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
  if (observed.toDateString() === now.toDateString()) {
    return observed.toLocaleTimeString([], time);
  }
  return observed.toLocaleString([], {
    ...time,
    day: 'numeric',
    month: 'short',
    ...(observed.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}

/**
 * How old a saved reading can get before the app fetches a new one on page load.
 *
 * `observed_at` is NEA's own update time for the 2-hour nowcast, which NEA publishes roughly every
 * 30 minutes, so even a reading fetched a moment ago can be up to ~30 minutes old. An hour leaves
 * room for that without re-fetching on every page load.
 */
export const STALE_AFTER_MS = 60 * 60 * 1000;

/** True when a saved reading is missing, unreadable, or older than {@link STALE_AFTER_MS}. */
export function isStale(observedAt: string | null | undefined, now: number = Date.now()): boolean {
  if (!observedAt) return true;
  const observed = Date.parse(observedAt);
  return Number.isNaN(observed) || now - observed > STALE_AFTER_MS;
}

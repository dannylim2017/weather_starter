import { describe, expect, it } from 'vitest';
import { formatObservedAt } from './components/format';
import { isStale, STALE_AFTER_MS } from './weatherAge';

describe('isStale', () => {
  const now = Date.parse('2026-12-02T17:00:00+08:00');

  it('treats missing or unreadable timestamps as stale', () => {
    expect(isStale(null, now)).toBe(true);
    expect(isStale(undefined, now)).toBe(true);
    expect(isStale('', now)).toBe(true);
    expect(isStale('not a date', now)).toBe(true);
  });

  it('keeps a reading within the window', () => {
    expect(isStale('2026-12-02T16:30:00+08:00', now)).toBe(false);
    expect(isStale(new Date(now - STALE_AFTER_MS).toISOString(), now)).toBe(false);
  });

  it('flags a reading older than the window', () => {
    expect(isStale(new Date(now - STALE_AFTER_MS - 1).toISOString(), now)).toBe(true);
    expect(isStale('2026-11-16T14:06:40+08:00', now)).toBe(true);
  });
});

describe('formatObservedAt', () => {
  const now = new Date(2026, 11, 2, 17, 0);
  const timeOnly = (date: Date) =>
    date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  it('returns null for missing or unreadable input', () => {
    expect(formatObservedAt(null, now)).toBeNull();
    expect(formatObservedAt('', now)).toBeNull();
    expect(formatObservedAt('not a date', now)).toBeNull();
  });

  it('shows only the time for a reading from today', () => {
    const observed = new Date(2026, 11, 2, 14, 6);
    expect(formatObservedAt(observed.toISOString(), now)).toBe(timeOnly(observed));
  });

  it('adds the date for a reading from another day', () => {
    const observed = new Date(2026, 10, 16, 14, 6);
    const text = formatObservedAt(observed.toISOString(), now);
    expect(text).not.toBe(timeOnly(observed));
    expect(text).toContain('16');
    expect(text).not.toContain('2026');
  });

  it('adds the year for a reading from another year', () => {
    const observed = new Date(2025, 11, 31, 23, 0);
    expect(formatObservedAt(observed.toISOString(), now)).toContain('2025');
  });
});

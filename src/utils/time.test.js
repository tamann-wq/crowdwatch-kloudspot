import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatHour,
  formatRelative,
  formatUtcOffset,
  previousDayWindow,
  safeTimeZone,
  startOfZonedDay,
  todayRange,
  zonedDateRangeToUtc,
  zonedDateString,
} from './time';

const iso = (ms) => new Date(ms).toISOString();
const NOW = Date.UTC(2026, 11, 15, 9, 30); // 2026-12-15T09:30Z

describe('startOfZonedDay', () => {
  it.each([
    ['Asia/Dubai', '2026-12-14T20:00:00.000Z'],
    ['America/Los_Angeles', '2026-12-15T08:00:00.000Z'],
    ['Asia/Kolkata', '2026-12-14T18:30:00.000Z'], // half-hour offset
    ['Asia/Tokyo', '2026-12-14T15:00:00.000Z'],
    ['UTC', '2026-12-15T00:00:00.000Z'],
  ])('local midnight in %s', (tz, expected) => {
    expect(iso(startOfZonedDay(NOW, tz))).toBe(expected);
  });

  it('handles DST transition days', () => {
    // US spring-forward (23h day) and fall-back (25h day)
    expect(iso(startOfZonedDay(Date.UTC(2026, 2, 8, 20), 'America/Los_Angeles'))).toBe('2026-03-08T08:00:00.000Z');
    expect(iso(startOfZonedDay(Date.UTC(2026, 10, 1, 20), 'America/Los_Angeles'))).toBe('2026-11-01T07:00:00.000Z');
  });

  it('falls back to UTC for an invalid timezone', () => {
    expect(safeTimeZone('Not/AZone')).toBe('UTC');
    expect(iso(startOfZonedDay(NOW, 'Not/AZone'))).toBe('2026-12-15T00:00:00.000Z');
  });
});

describe('today / previous-day windows', () => {
  it('today runs from site midnight to now', () => {
    expect(todayRange('Asia/Dubai', NOW)).toEqual({ fromUtc: Date.parse('2026-12-14T20:00:00Z'), toUtc: NOW });
  });
  it('previous day covers the same elapsed time', () => {
    const today = todayRange('Asia/Dubai', NOW);
    const prev = previousDayWindow('Asia/Dubai', today);
    expect(iso(prev.fromUtc)).toBe('2026-12-13T20:00:00.000Z');
    expect(prev.toUtc - prev.fromUtc).toBe(today.toUtc - today.fromUtc);
  });
});

describe('calendar date ranges', () => {
  it('converts an inclusive site-local range to UTC', () => {
    const r = zonedDateRangeToUtc('2026-12-14', '2026-12-15', 'America/Los_Angeles');
    expect(iso(r.fromUtc)).toBe('2026-12-14T08:00:00.000Z');
    expect(iso(r.toUtc)).toBe('2026-12-16T07:59:59.999Z');
  });
  it('caps the end of the range', () => {
    const r = zonedDateRangeToUtc('2026-12-15', '2026-12-15', 'Asia/Kolkata', NOW);
    expect(r.toUtc).toBe(NOW);
  });
  it('a DST spring-forward day is 23 hours long', () => {
    const r = zonedDateRangeToUtc('2026-03-08', '2026-03-08', 'America/Los_Angeles');
    expect(r.toUtc + 1 - r.fromUtc).toBe(23 * 3_600_000);
  });
  it('derives the site-local date and shifts dates across month/year ends', () => {
    expect(zonedDateString(Date.UTC(2026, 11, 15, 20), 'Asia/Tokyo')).toBe('2026-12-16');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('formatting', () => {
  it('formats hours and offsets in the site timezone', () => {
    expect(formatHour(Date.parse('2026-12-14T20:00:00Z'), 'Asia/Dubai')).toBe('00:00');
    expect(formatUtcOffset(NOW, 'Asia/Dubai')).toBe('GMT+4');
    expect(formatUtcOffset(NOW, 'Asia/Kolkata')).toBe('GMT+5:30');
    expect(formatUtcOffset(NOW, 'America/Los_Angeles')).toBe('GMT-8');
    expect(formatUtcOffset(NOW, 'UTC')).toBe('UTC');
  });
  it('formats relative times', () => {
    expect(formatRelative(NOW - 2_000, NOW)).toBe('just now');
    expect(formatRelative(NOW - 42_000, NOW)).toBe('42s ago');
    expect(formatRelative(NOW - 5 * 60_000, NOW)).toBe('5m ago');
    expect(formatRelative(NOW - 2 * 3_600_000, NOW)).toBe('2h ago');
  });
});

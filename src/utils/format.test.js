import { describe, expect, it } from 'vitest';
import { formatDuration, formatNumber, percentChange, shortZoneName } from './format';
import { presetRange } from './dateRanges';

describe('percentChange — never invents a baseline', () => {
  it('returns null without a usable previous value', () => {
    expect(percentChange(10, null)).toBeNull();
    expect(percentChange(10, undefined)).toBeNull();
    expect(percentChange(10, 0)).toBeNull();
    expect(percentChange(null, 5)).toBeNull();
  });
  it('computes the change when a baseline exists', () => {
    expect(percentChange(110, 100)).toBeCloseTo(10);
    expect(percentChange(50, 100)).toBeCloseTo(-50);
  });
});

describe('formatDuration', () => {
  it.each([
    [31.62, '31m 37s'],
    [75.5, '1h 15m'],
    [0.4, '24s'],
    [0, '0s'],
    [null, '—'],
    [-1, '—'],
  ])('%s minutes → %s', (input, expected) => expect(formatDuration(input)).toBe(expected));
});

describe('formatNumber / shortZoneName', () => {
  it('formats numbers and missing values', () => {
    expect(formatNumber(1234567)).toBe('1,234,567');
    expect(formatNumber(20.42, 1)).toBe('20.4');
    expect(formatNumber(undefined)).toBe('—');
  });
  it('strips the site name from zone names', () => {
    expect(shortZoneName('Dubai Mall HIGH Zone', 'Dubai Mall')).toBe('High zone');
    expect(shortZoneName('Other Zone', 'Dubai Mall')).toBe('Other zone');
    expect(shortZoneName('', 'Dubai Mall')).toBe('');
  });
});

describe('date presets', () => {
  it('builds site-local calendar ranges', () => {
    expect(presetRange('today', '2026-12-15')).toEqual({ preset: 'today', from: '2026-12-15', to: '2026-12-15' });
    expect(presetRange('yesterday', '2026-12-15')).toEqual({ preset: 'yesterday', from: '2026-12-14', to: '2026-12-14' });
    expect(presetRange('7d', '2026-12-15')).toEqual({ preset: '7d', from: '2026-12-09', to: '2026-12-15' });
  });
});

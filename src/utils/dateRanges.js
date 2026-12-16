import { addDays } from './time';

export const RANGE_PRESETS = [
  { id: 'today', label: 'Today', days: 0 },
  { id: 'yesterday', label: 'Yesterday', days: 1, single: true },
  { id: '7d', label: 'Last 7 days', days: 6 },
];

/** Range for a preset, as "YYYY-MM-DD" calendar dates in the site timezone (`today` = site-local date). */
export function presetRange(presetId, today) {
  const p = RANGE_PRESETS.find((x) => x.id === presetId) ?? RANGE_PRESETS[0];
  if (p.single) {
    const d = addDays(today, -p.days);
    return { preset: p.id, from: d, to: d };
  }
  return { preset: p.id, from: addDays(today, -p.days), to: today };
}

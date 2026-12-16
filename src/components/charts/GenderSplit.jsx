import { formatNumber } from '../../utils/format';
import { CHART } from './chartTheme';

/**
 * Proportion bar for the current male/female split (the "pie" view from the brief,
 * as a bar: easier to compare and to label). Values come straight from the source.
 */
export default function GenderSplit({ male, female, caption }) {
  const total = male + female;
  if (!total) return null;
  const malePct = (male / total) * 100;
  const segments = [
    { key: 'male', label: 'Male', value: male, pct: malePct, color: CHART.male },
    { key: 'female', label: 'Female', value: female, pct: 100 - malePct, color: CHART.female },
  ];
  return (
    <div className="rounded-xl border border-line bg-surface-2/60 p-3.5">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
        <span className="flex items-center gap-1.5 font-medium text-ink-2">
          <span className="relative flex size-1.5">
            <span className="absolute inset-0 animate-live rounded-full bg-ok text-ok" />
            <span className="relative size-1.5 rounded-full bg-ok" />
          </span>
          {caption}
        </span>
        <span className="flex gap-4">
          {segments.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5 text-ink-2">
              <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} aria-hidden="true" />
              {s.label}
              <span className="font-semibold text-ink tabular">{formatNumber(s.value)}</span>
              <span className="text-ink-3 tabular">({formatNumber(s.pct, 0)}%)</span>
            </span>
          ))}
        </span>
      </div>
      <div
        className="flex h-2 gap-[3px] overflow-hidden rounded-full"
        role="img"
        aria-label={`${caption}: ${formatNumber(male)} male, ${formatNumber(female)} female`}
      >
        {segments.map((s) =>
          s.value > 0 ? (
            <span
              key={s.key}
              className="h-full transition-[width] duration-700 ease-out first:rounded-l-full last:rounded-r-full"
              style={{ width: `${s.pct}%`, backgroundColor: s.color }}
            />
          ) : null,
        )}
      </div>
    </div>
  );
}

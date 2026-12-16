import { formatHour } from '../../utils/time';
import { formatNumber } from '../../utils/format';

/** Shared ink tooltip: hour range in the site timezone + one row per series. */
export default function ChartTooltip({ active, payload, label, timeZone, unit = '' }) {
  if (!active || !payload?.length) return null;
  const start = Number(label);
  return (
    <div className="min-w-44 rounded-xl border border-night-line bg-night px-3.5 py-3 text-xs text-white shadow-(--shadow-pop)">
      <p className="mb-2 font-mono text-[11px] text-night-text">
        {formatHour(start, timeZone)} – {formatHour(start + 3_600_000, timeZone)}
      </p>
      <ul className="space-y-1.5">
        {payload.map((item) => (
          <li key={item.dataKey} className="flex items-center justify-between gap-5">
            <span className="flex items-center gap-2 text-white/80">
              <span className="size-2 rounded-full ring-2 ring-white/10" style={{ backgroundColor: item.color }} aria-hidden="true" />
              {item.name}
            </span>
            <span className="font-semibold tabular">
              {formatNumber(item.value, 1)}
              {unit}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

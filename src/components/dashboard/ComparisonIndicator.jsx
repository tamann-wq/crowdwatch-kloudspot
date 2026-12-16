import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { formatNumber, percentChange } from '../../utils/format';
import { cn } from '../../utils/cn';


export default function ComparisonIndicator({ current, previous, unit = '', digits = 0 }) {
  const change = percentChange(current, previous);
  if (change === null) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-ink-3">
        <span className="h-px w-3 bg-line-strong" aria-hidden="true" />
        <span>No previous-day data</span>
      </span>
    );
  }
  const flat = Math.abs(change) < 0.5;
  const Icon = flat ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-3">
      <span
        className={cn(
          'inline-flex h-5 items-center gap-0.5 rounded-md px-1.5 font-semibold tabular',
          flat ? 'bg-ink/[0.05] text-ink-2' : 'bg-brand-50 text-brand-700',
        )}
      >
        <Icon className="size-3.5" aria-hidden="true" />
        {flat ? '0%' : `${change > 0 ? '+' : '−'}${formatNumber(Math.abs(change), 1)}%`}
      </span>
      <span>
        vs {formatNumber(previous, digits)}
        {unit} yesterday
      </span>
    </span>
  );
}

import { useState } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import SegmentedControl from '../common/SegmentedControl';
import StatePanel from '../common/StatePanel';
import { cn } from '../../utils/cn';

const VIEWS = [
  { id: 'chart', label: 'Chart', icon: BarChart3 },
  { id: 'table', label: 'Table', icon: Table2 },
];

/**
 * Card wrapper for every chart: header, chart/table toggle (accessible data view),
 * and consistent loading / error / empty states.
 */
export default function ChartCard({
  title,
  subtitle,
  extra,
  loading,
  error,
  onRetry,
  isEmpty,
  emptyTitle,
  emptyMessage,
  renderChart,
  renderTable,
  height = 288,
  className,
}) {
  const [view, setView] = useState('chart');
  const ready = !loading && !error && !isEmpty;

  return (
    // min-w-0: grid items default to min-width:auto, which lets the measured SVG widen the track on mobile
    <section className={cn('card enter flex min-w-0 flex-col', className)}>
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-ink-3">{subtitle}</p>}
        </div>
        {renderTable && <SegmentedControl label={`${title} view`} options={VIEWS} value={view} onChange={setView} />}
      </header>
      {extra && ready && <div className="px-5 pt-4">{extra}</div>}

      <div className="flex-1 px-3 pt-4 pb-4 sm:px-5" style={{ minHeight: height }}>
        {loading ? (
          <div aria-hidden="true" className="skeleton h-full w-full rounded-xl" style={{ minHeight: height - 16 }} />
        ) : error ? (
          <StatePanel variant="error" message={error.message} onRetry={onRetry} />
        ) : isEmpty ? (
          <StatePanel title={emptyTitle} message={emptyMessage} />
        ) : view === 'table' && renderTable ? (
          <div
            className="overflow-auto rounded-lg border border-line"
            style={{ maxHeight: height }}
            tabIndex={0}
            role="region"
            aria-label={`${title} data table`}
          >
            {renderTable()}
          </div>
        ) : (
          <div style={{ height }}>{renderChart()}</div>
        )}
      </div>
    </section>
  );
}

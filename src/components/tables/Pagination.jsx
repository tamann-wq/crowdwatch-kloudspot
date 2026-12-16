import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import SelectMenu from '../common/SelectMenu';
import { formatNumber } from '../../utils/format';
import { cn } from '../../utils/cn';

const PAGE_SIZE_OPTIONS = [
  { value: 25, label: '25', description: 'Compact — quick scanning' },
  { value: 50, label: '50', description: 'Default' },
  { value: 100, label: '100', description: 'Dense — fewer page turns' },
];

/** Compact page window: 1 … 4 5 6 … 20 */
function pageWindow(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current, current - 1, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (current >= total - 2) [total - 3, total - 2, total - 1].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  return sorted.flatMap((p, i) => (i > 0 && p - sorted[i - 1] > 1 ? ['gap-' + p, p] : [p]));
}

const btn =
  'inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[13px] font-medium text-ink-2 transition-colors hover:bg-ink/5 hover:text-ink disabled:pointer-events-none disabled:opacity-35';

export default function Pagination({ page, totalPages, totalRecords, pageSize, onPageChange, onPageSizeChange, disabled }) {
  const from = totalRecords === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalRecords);
  const atStart = page <= 1;
  const atEnd = page >= totalPages;

  return (
    <nav aria-label="Pagination" className="flex flex-col items-center justify-between gap-3 border-t border-line bg-surface-2/60 px-5 py-3 md:flex-row">
      <div className="flex items-center gap-4 text-xs text-ink-3">
        <span aria-live="polite">
          Showing <span className="font-semibold text-ink tabular">{formatNumber(from)}–{formatNumber(to)}</span> of{' '}
          <span className="font-semibold text-ink tabular">{formatNumber(totalRecords)}</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true">Rows</span>
          <SelectMenu
            label="Rows"
            menuTitle="Rows per page"
            value={pageSize}
            options={PAGE_SIZE_OPTIONS}
            onChange={(size) => onPageSizeChange(Number(size))}
            disabled={disabled}
            placement="top"
            align="right"
          />
        </span>
      </div>

      <div className="flex items-center gap-1">
        <button type="button" className={cn(btn, 'hidden sm:inline-flex')} disabled={disabled || atStart} onClick={() => onPageChange(1)} aria-label="First page">
          <ChevronsLeft className="size-4" />
        </button>
        <button type="button" className={cn(btn, 'gap-1 pr-3')} disabled={disabled || atStart} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft className="size-4" aria-hidden="true" />
          Previous
        </button>
        <ol className="hidden items-center gap-0.5 sm:flex">
          {pageWindow(page, totalPages).map((p) =>
            typeof p === 'string' ? (
              <li key={p} className="px-1.5 text-ink-3" aria-hidden="true">
                …
              </li>
            ) : (
              <li key={p}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onPageChange(p)}
                  aria-current={p === page ? 'page' : undefined}
                  aria-label={`Page ${p}`}
                  className={cn(
                    btn,
                    'tabular',
                    p === page && 'bg-ink text-white shadow-(--shadow-xs) hover:bg-ink hover:text-white',
                  )}
                >
                  {p}
                </button>
              </li>
            ),
          )}
        </ol>
        <span className="px-2 font-mono text-xs text-ink-3 tabular sm:hidden">
          Page {page} of {totalPages}
        </span>
        <button type="button" className={cn(btn, 'gap-1 pl-3')} disabled={disabled || atEnd} onClick={() => onPageChange(page + 1)}>
          Next
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
        <button type="button" className={cn(btn, 'hidden sm:inline-flex')} disabled={disabled || atEnd} onClick={() => onPageChange(totalPages)} aria-label="Last page">
          <ChevronsRight className="size-4" />
        </button>
      </div>
    </nav>
  );
}

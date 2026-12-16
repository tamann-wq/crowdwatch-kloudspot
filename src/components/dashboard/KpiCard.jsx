import { AlertTriangle } from 'lucide-react';
import { cn } from '../../utils/cn';


export default function KpiCard({ label, icon: Icon, value, unit, badge, footer, aside, loading, error, variant = 'default', className }) {
  const night = variant === 'night';
  return (
    <article
      className={cn(
        'enter flex min-h-[156px] min-w-0 flex-col p-5',
        night ? 'card-night relative overflow-hidden' : 'card card-interactive',
        className,
      )}
      aria-busy={loading || undefined}
    >
      {night && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 size-56 rounded-full bg-brand-600/25 blur-3xl"
        />
      )}
      <div className="relative flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {Icon && (
            <span
              className={cn(
                'flex size-7 items-center justify-center rounded-lg ring-1 ring-inset',
                night ? 'bg-white/[0.06] text-white/80 ring-white/10' : 'bg-surface-2 text-ink-2 ring-line',
              )}
            >
              <Icon className="size-[15px]" aria-hidden="true" />
            </span>
          )}
          <h2 className={cn('text-[13px] font-medium whitespace-nowrap', night ? 'text-night-text' : 'text-ink-2')}>{label}</h2>
        </div>
        {!loading && !error && badge}
      </div>

      {loading ? (
        <div className="relative mt-5 space-y-3">
          <div aria-hidden="true" className={cn('h-9 w-28 rounded-md', night ? 'skeleton-night' : 'skeleton')} />
          <div aria-hidden="true" className={cn('h-3.5 w-40 rounded-md', night ? 'skeleton-night' : 'skeleton')} />
        </div>
      ) : error ? (
        <div role="alert" className={cn('relative mt-5 flex items-start gap-2 text-xs', night ? 'text-red-300' : 'text-danger')}>
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>Couldn’t load this metric. {error.message}</span>
        </div>
      ) : (
        <>
          <div className="relative mt-4 flex items-end justify-between gap-3">
            <p className="flex min-w-0 items-baseline gap-1.5">
              <span className={cn('display-number text-[34px] leading-none tabular', night ? 'text-white' : 'text-ink')}>{value}</span>
              {unit && <span className={cn('text-[13px] font-medium', night ? 'text-night-text' : 'text-ink-3')}>{unit}</span>}
            </p>
            {aside && <div className="shrink-0">{aside}</div>}
          </div>
          <div className="relative mt-auto pt-4">{footer}</div>
        </>
      )}
    </article>
  );
}

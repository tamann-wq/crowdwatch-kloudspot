import { RotateCw, TriangleAlert } from 'lucide-react';
import RelativeTime from './RelativeTime';

/**
 * Subtle banner shown when a background refresh failed but the last successful data
 * is still on screen. Disappears automatically once a refresh succeeds.
 */
export default function StaleDataNotice({ updatedAt, error, onRetry, retrying }) {
  return (
    <div
      role="status"
      className="enter flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-warn/20 bg-warn-soft px-4 py-2.5 text-[13px] text-warn"
    >
      <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1">
        <span className="font-semibold">Data may be outdated.</span>{' '}
        <span>
          The latest refresh failed{error?.message ? ` (${error.message})` : ''}.
          {updatedAt && <RelativeTime utc={updatedAt} prefix=" Showing data from " />}
        </span>
      </p>
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className="inline-flex h-7 items-center gap-1.5 rounded-md bg-surface/70 px-2.5 text-[13px] font-medium ring-1 ring-warn/20 transition-colors hover:bg-surface disabled:opacity-60"
      >
        <RotateCw className={retrying ? 'size-3.5 animate-spin' : 'size-3.5'} aria-hidden="true" />
        Retry
      </button>
    </div>
  );
}

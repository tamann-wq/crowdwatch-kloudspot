import { RotateCw } from 'lucide-react';
import { useSocketStatus } from '../../hooks/useLive';
import { cn } from '../../utils/cn';

const STATES = {
  connected: { label: 'Live', dot: 'bg-ok', text: 'text-ok', pill: 'bg-ok-soft ring-ok/15', pulse: true },
  connecting: { label: 'Connecting', dot: 'bg-ink-3', text: 'text-ink-2', pill: 'bg-surface ring-line-strong' },
  reconnecting: { label: 'Reconnecting', dot: 'bg-warn', text: 'text-warn', pill: 'bg-warn-soft ring-warn/20', pulse: true },
  offline: { label: 'Offline', dot: 'bg-danger', text: 'text-danger', pill: 'bg-danger-soft ring-danger/20', retry: true },
  unauthorized: { label: 'Live feed unavailable', dot: 'bg-danger', text: 'text-danger', pill: 'bg-danger-soft ring-danger/20', retry: true },
};

/** Real-time connection indicator — colour is always paired with a text label. */
export default function ConnectionStatus({ compact = false }) {
  const { status, reconnect } = useSocketStatus();
  const s = STATES[status] ?? STATES.connecting;

  return (
    <div className="flex items-center gap-1">
      <span
        role="status"
        aria-live="polite"
        title={`Real-time feed: ${s.label}`}
        className={cn('inline-flex h-7 items-center gap-2 rounded-full px-2.5 text-xs font-medium ring-1 ring-inset', s.pill, s.text)}
      >
        <span className="relative flex size-2">
          {s.pulse && <span className={cn('absolute inset-0 rounded-full', s.dot, 'animate-live text-current')} />}
          <span className={cn('relative inline-flex size-2 rounded-full', s.dot)} />
        </span>
        <span className={cn(compact && 'sr-only sm:not-sr-only')}>{s.label}</span>
      </span>
      {s.retry && (
        <button
          type="button"
          onClick={reconnect}
          className="rounded-md p-1.5 text-ink-3 transition-colors hover:bg-ink/5 hover:text-ink"
          aria-label="Retry real-time connection"
        >
          <RotateCw className="size-4" />
        </button>
      )}
    </div>
  );
}

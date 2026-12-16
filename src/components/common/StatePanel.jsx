import { AlertTriangle, Inbox, RotateCw } from 'lucide-react';
import { cn } from '../../utils/cn';
import Button from './Button';

/** Shared empty / error placeholder so every data view handles both states consistently. */
export default function StatePanel({ variant = 'empty', title, message, onRetry, className }) {
  const isError = variant === 'error';
  const Icon = isError ? AlertTriangle : Inbox;
  return (
    <div
      role={isError ? 'alert' : undefined}
      className={cn('flex flex-col items-center justify-center px-6 py-10 text-center', className)}
    >
      <span
        className={cn(
          'relative mb-4 flex size-11 items-center justify-center rounded-xl ring-1 ring-inset',
          isError ? 'bg-danger-soft text-danger ring-danger/15' : 'bg-surface-2 text-ink-3 ring-line',
        )}
      >
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <p className="text-[15px] font-semibold tracking-tight text-ink">
        {title ?? (isError ? 'Something went wrong' : 'No data yet')}
      </p>
      {message && <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-ink-3">{message}</p>}
      {onRetry && (
        <Button variant="secondary" size="sm" icon={RotateCw} onClick={onRetry} className="mt-5">
          Try again
        </Button>
      )}
    </div>
  );
}

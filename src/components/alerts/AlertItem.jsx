import { LogIn, LogOut } from 'lucide-react';
import Badge from '../common/Badge';
import { formatClock, formatRelative } from '../../utils/time';
import { shortZoneName } from '../../utils/format';
import { cn } from '../../utils/cn';
import { SEVERITY } from './severity';

/** One timeline row: direction node, visitor + action, zone/site, severity and time. */
export default function AlertItem({ alert, timeZone, now, siteName }) {
  const isEntry = alert.direction === 'entry';
  const sev = SEVERITY[alert.severity] ?? SEVERITY.low;
  const DirIcon = isEntry ? LogIn : LogOut;
  return (
    <li className="group relative flex items-start gap-3 py-2.5 pl-0.5">
      {/* timeline rail */}
      <span aria-hidden="true" className="absolute top-10 bottom-0 left-[17px] w-px bg-line group-last:hidden" />
      <span
        className={cn(
          'relative z-10 mt-0.5 flex size-[34px] shrink-0 items-center justify-center rounded-full ring-4 ring-surface',
          isEntry ? 'bg-brand-50 text-brand-700' : 'bg-ink/[0.05] text-ink-2',
        )}
        aria-hidden="true"
      >
        <DirIcon className="size-4" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="truncate text-[13.5px] text-ink">
          <span className="font-medium">{alert.personName}</span>{' '}
          <span className={isEntry ? 'text-brand-700' : 'text-ink-3'}>{isEntry ? 'entered' : 'exited'}</span>
        </p>
        <p className="mt-0.5 truncate text-xs text-ink-3">
          {shortZoneName(alert.zoneName, siteName || alert.siteName) || 'Unknown zone'} · {alert.siteName || siteName}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 pt-0.5">
        <Badge tone={sev.tone} icon={sev.icon}>
          {sev.label}
        </Badge>
        <time
          dateTime={new Date(alert.ts).toISOString()}
          title={formatClock(alert.ts, timeZone)}
          className="font-mono text-[11px] text-ink-3 tabular"
        >
          {formatRelative(alert.ts, now)}
        </time>
      </div>
    </li>
  );
}

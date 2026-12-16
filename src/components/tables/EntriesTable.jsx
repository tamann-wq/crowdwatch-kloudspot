import Avatar from '../common/Avatar';
import Badge from '../common/Badge';
import { SEVERITY } from '../alerts/severity';
import { capitalize, formatDuration, shortZoneName } from '../../utils/format';
import { formatClock, formatDate } from '../../utils/time';
import { cn } from '../../utils/cn';

/** Two-line timestamp from the raw UTC epoch, in the site timezone. */
function TimeCell({ utc, timeZone }) {
  if (typeof utc !== 'number') return <span className="text-ink-3">—</span>;
  return (
    <time dateTime={new Date(utc).toISOString()} className="block leading-tight">
      <span className="block font-mono text-[13px] font-medium text-ink tabular">{formatClock(utc, timeZone)}</span>
      <span className="mt-0.5 block text-[11.5px] text-ink-3">{formatDate(utc, timeZone)}</span>
    </time>
  );
}

function StatusBadge({ inside }) {
  return inside ? (
    <Badge tone="ok">
      <span className="relative flex size-1.5" aria-hidden="true">
        <span className="absolute inset-0 animate-live rounded-full bg-ok text-ok" />
        <span className="relative size-1.5 rounded-full bg-ok" />
      </span>
      Inside
    </Badge>
  ) : (
    <Badge tone="neutral">Exited</Badge>
  );
}

function SeverityBadge({ severity }) {
  const sev = SEVERITY[severity];
  if (!sev) return <span className="text-ink-3">—</span>;
  return (
    <Badge tone={sev.tone} icon={sev.icon}>
      {sev.label}
    </Badge>
  );
}

const StillInside = () => <span className="text-[13px] font-medium text-ok">Still inside</span>;

const genderLabel = (g) => (g === 'male' || g === 'female' ? capitalize(g) : '—');

const rowKey = (r, i) => `${r.personId ?? 'p'}-${r.entryUtc ?? i}-${r.zoneId ?? ''}`;

const COLUMNS = ['Visitor', 'Gender', 'Zone', 'Entry time', 'Exit time', 'Dwell time', 'Status', 'Severity'];

/** Table on ≥md screens, stacked cards on mobile. Every value is derived from the API record. */
export default function EntriesTable({ records, site, dimmed }) {
  const tz = site.timezone;
  return (
    <div className={cn('transition-opacity duration-200', dimmed && 'opacity-50')} aria-busy={dimmed || undefined}>
      {/* Desktop / tablet — focusable so keyboard users can scroll it horizontally on narrower screens. */}
      <div className="hidden overflow-x-auto md:block" tabIndex={0} role="region" aria-label={`Visitor entries for ${site.name}`}>
        <table className="w-full min-w-[920px] text-[13.5px]">
          <caption className="sr-only">Visitor entry and exit records for {site.name}</caption>
          <thead>
            <tr className="border-b border-line bg-surface-2/80">
              {COLUMNS.map((c) => (
                <th key={c} scope="col" className="px-5 py-3 text-left text-[11px] font-semibold tracking-[0.06em] whitespace-nowrap text-ink-3 uppercase">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {records.map((r, i) => {
              const inside = r.exitUtc == null;
              return (
                <tr
                  key={rowKey(r, i)}
                  className="border-b border-line/70 transition-colors last:border-0 hover:bg-surface-2"
                >
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={r.personName} />
                      <span className="font-medium text-ink">{r.personName || 'Unknown visitor'}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-ink-2">{genderLabel(r.gender)}</td>
                  <td className="px-5 py-3 whitespace-nowrap text-ink-2" title={r.zoneName}>
                    {shortZoneName(r.zoneName, site.name) || '—'}
                  </td>
                  <td className="px-5 py-3">
                    <TimeCell utc={r.entryUtc} timeZone={tz} />
                  </td>
                  <td className="px-5 py-3">{inside ? <StillInside /> : <TimeCell utc={r.exitUtc} timeZone={tz} />}</td>
                  <td className="px-5 py-3 font-mono text-[13px] font-medium whitespace-nowrap text-ink tabular">{formatDuration(r.dwellMinutes)}</td>
                  <td className="px-5 py-3">
                    <StatusBadge inside={inside} />
                  </td>
                  <td className="px-5 py-3">
                    <SeverityBadge severity={r.severity} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile */}
      <ul className="divide-y divide-line md:hidden">
        {records.map((r, i) => {
          const inside = r.exitUtc == null;
          return (
            <li key={rowKey(r, i)} className="px-4 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={r.personName} />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{r.personName || 'Unknown visitor'}</p>
                    <p className="mt-0.5 text-xs text-ink-3">
                      {genderLabel(r.gender)} · {shortZoneName(r.zoneName, site.name) || '—'}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <StatusBadge inside={inside} />
                  <SeverityBadge severity={r.severity} />
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-line bg-surface px-3 py-2.5 text-xs">
                <div>
                  <dt className="eyebrow">Entry</dt>
                  <dd className="mt-1">
                    <TimeCell utc={r.entryUtc} timeZone={tz} />
                  </dd>
                </div>
                <div>
                  <dt className="eyebrow">Exit</dt>
                  <dd className="mt-1">{inside ? <StillInside /> : <TimeCell utc={r.exitUtc} timeZone={tz} />}</dd>
                </div>
                <div>
                  <dt className="eyebrow">Dwell</dt>
                  <dd className="mt-1 font-mono text-[13px] font-medium text-ink tabular">{formatDuration(r.dwellMinutes)}</dd>
                </div>
              </dl>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

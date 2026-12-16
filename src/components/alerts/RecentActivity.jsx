import { Radio } from 'lucide-react';
import { useLiveAlerts, useSocketStatus } from '../../hooks/useLive';
import { useNow } from '../../hooks/useNow';
import StatePanel from '../common/StatePanel';
import AlertItem from './AlertItem';

const VISIBLE = 12;

/** Live entry/exit feed for the selected site (from Socket.IO `alert` events). */
export default function RecentActivity({ site, className }) {
  const alerts = useLiveAlerts(site?.siteId);
  const { status } = useSocketStatus();
  const now = useNow(5000);
  const visible = alerts.slice(0, VISIBLE);

  return (
    <section className={`card enter flex min-w-0 flex-col ${className ?? ''}`}>
      <header className="flex items-start justify-between gap-3 px-5 pt-5">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">Recent activity</h2>
          <p className="mt-0.5 text-xs text-ink-3">Live entries and exits · times in site local time</p>
        </div>
        {alerts.length > 0 && (
          <span className="shrink-0 rounded-full bg-ink/[0.05] px-2.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap text-ink-2 tabular">
            {alerts.length} {alerts.length === 1 ? 'event' : 'events'}
          </span>
        )}
      </header>

      {visible.length === 0 ? (
        <div className="flex flex-1 items-center">
          <StatePanel
            className="w-full"
            title={status === 'connected' ? 'Waiting for activity' : 'Live feed not connected'}
            message={
              status === 'connected'
                ? `New entries and exits at ${site?.name ?? 'this site'} will appear here as they happen.`
                : 'Activity will appear once the real-time connection is established.'
            }
          />
        </div>
      ) : (
        <ul aria-label={`Recent activity at ${site?.name ?? 'site'}`} className="mx-4 mt-3 max-h-[372px] flex-1 overflow-y-auto pr-1">
          {visible.map((a) => (
            <AlertItem key={a.eventId} alert={a} timeZone={site.timezone} now={now} siteName={site.name} />
          ))}
        </ul>
      )}
      <footer className="mt-2 flex items-center gap-1.5 border-t border-line px-5 py-3 text-xs text-ink-3">
        <Radio className="size-3.5" aria-hidden="true" />
        Most recent {VISIBLE} events received since you signed in
      </footer>
    </section>
  );
}

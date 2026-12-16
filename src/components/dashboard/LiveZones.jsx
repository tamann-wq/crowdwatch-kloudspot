import Badge from '../common/Badge';
import StatePanel from '../common/StatePanel';
import { useLiveOccupancy, useLiveZones } from '../../hooks/useLive';
import { capitalize, formatNumber, shortZoneName } from '../../utils/format';
import { SEVERITY } from '../alerts/severity';


export default function LiveZones({ site, className }) {
  const zoneCounts = useLiveZones(site?.siteId);
  const live = useLiveOccupancy(site?.siteId);
  const zones = site?.zones ?? [];
  const total = live?.siteOccupancy ?? 0;

  return (
    <section className={`card enter flex min-w-0 flex-col ${className ?? ''}`}>
      <header className="px-5 pt-5">
        <h2 className="text-[15px] font-semibold tracking-tight text-ink">Zones</h2>
        <p className="mt-0.5 text-xs text-ink-3">Live headcount by zone and security level</p>
      </header>
      {zones.length === 0 ? (
        <StatePanel title="No zones configured" message="This site has no zones in the site directory." />
      ) : (
        <ul className="flex-1 space-y-3 px-5 py-5">
          {zones.map((zone) => {
            const count = zoneCounts[zone.zoneId]?.count;
            const share = total > 0 && count != null ? Math.min(100, (count / total) * 100) : 0;
            const sev = SEVERITY[zone.securityLevel];
            return (
              <li key={zone.zoneId} className="rounded-xl border border-line bg-surface-2/60 px-3.5 py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-[13.5px] font-medium text-ink">{shortZoneName(zone.name, site.name)}</span>
                  <span className="text-[17px] font-semibold tracking-tight text-ink tabular">{count != null ? formatNumber(count) : '—'}</span>
                </div>
                <div className="mt-2.5 flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/[0.06]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600 transition-[width] duration-700 ease-out"
                      style={{ width: `${share}%` }}
                    />
                  </div>
                  {sev && (
                    <Badge tone={sev.tone} icon={sev.icon}>
                      {capitalize(zone.securityLevel)}
                    </Badge>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <footer className="border-t border-line px-5 py-3 text-xs text-ink-3">
        {Object.keys(zoneCounts).length < zones.length
          ? 'Zones show “—” until their first live update arrives.'
          : 'Bar length shows each zone’s share of the current site occupancy.'}
      </footer>
    </section>
  );
}

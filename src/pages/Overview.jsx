import { useState } from 'react';
import { Clock, DoorOpen, RotateCw, TrendingUp, UsersRound } from 'lucide-react';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import PageHeader from '../components/common/PageHeader';
import RelativeTime from '../components/common/RelativeTime';
import SiteClock from '../components/common/SiteClock';
import SiteGate from '../components/common/SiteGate';
import Sparkline from '../components/common/Sparkline';
import StaleDataNotice from '../components/common/StaleDataNotice';
import RecentActivity from '../components/alerts/RecentActivity';
import ChartCard from '../components/charts/ChartCard';
import DemographicsChart, { SeriesLegend } from '../components/charts/DemographicsChart';
import GenderSplit from '../components/charts/GenderSplit';
import OccupancyChart from '../components/charts/OccupancyChart';
import SimpleTable from '../components/tables/SimpleTable';
import ComparisonIndicator from '../components/dashboard/ComparisonIndicator';
import KpiCard from '../components/dashboard/KpiCard';
import LiveZones from '../components/dashboard/LiveZones';
import { useLiveOccupancy } from '../hooks/useLive';
import { useOverviewAnalytics } from '../hooks/useOverviewAnalytics';
import { formatNumber } from '../utils/format';
import { formatHour, formatUtcOffset } from '../utils/time';

export default function Overview() {
  return <SiteGate>{(site) => <Dashboard key={site.siteId} site={site} />}</SiteGate>;
}

/**
 * Keyed by siteId: switching sites remounts, so no state from the previous site survives.
 * Deliberately has no clock or live-event subscription: those live in small leaf components
 * (SiteClock, RelativeTime, LiveOccupancyCard, LiveGenderSplit) so the charts only re-render
 * when their own data changes.
 */
function Dashboard({ site }) {
  const tz = site.timezone;
  // UTC offset only changes on DST transitions; computing it once per mount is sufficient.
  const [offset] = useState(() => formatUtcOffset(Date.now(), tz));
  const { summary, occupancy, demographics, refetchAll, isRefreshing, updatedAt, staleError } = useOverviewAnalytics(site);

  const occ = occupancy.data;
  const sum = summary.data;
  const demo = demographics.data;
  const hourRange = `00:00 – now · ${tz} (${offset})`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description={
          <>
            <span className="font-medium text-ink">{site.name}</span>
            <span className="text-ink-3">
              {' '}
              · {[site.city, site.country].filter(Boolean).join(', ')} · <SiteClock timeZone={tz} />
            </span>
          </>
        }
        actions={
          <>
            {updatedAt && <RelativeTime utc={updatedAt} prefix="Updated " className="font-mono text-[11.5px] text-ink-3" />}
            <Button variant="secondary" size="sm" icon={RotateCw} onClick={refetchAll} loading={isRefreshing}>
              Refresh
            </Button>
          </>
        }
      />

      {staleError && <StaleDataNotice updatedAt={updatedAt} error={staleError} onRetry={refetchAll} retrying={isRefreshing} />}

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <LiveOccupancyCard siteId={site.siteId} occupancy={occupancy} tz={tz} />

        <KpiCard
          label="Today’s footfall"
          icon={DoorOpen}
          loading={summary.isLoading}
          error={summary.error && !sum ? summary.error : null}
          value={formatNumber(sum?.footfall)}
          unit="entries"
          footer={<ComparisonIndicator current={sum?.footfall} previous={sum?.footfallPrev} />}
        />

        <KpiCard
          label="Average dwell time"
          icon={Clock}
          loading={summary.isLoading}
          error={summary.error && !sum ? summary.error : null}
          value={sum?.avgDwell != null ? formatNumber(sum.avgDwell, 1) : '—'}
          unit={sum?.avgDwell != null ? 'min' : undefined}
          footer={
            sum?.avgDwell != null ? (
              <ComparisonIndicator current={sum.avgDwell} previous={sum.avgDwellPrev} unit=" min" digits={1} />
            ) : (
              <span className="text-xs text-ink-3">No completed visits yet today</span>
            )
          }
        />

        <KpiCard
          label="Today’s peak occupancy"
          icon={TrendingUp}
          loading={occupancy.isLoading}
          error={occupancy.error && !occ ? occupancy.error : null}
          value={occ?.peak ? formatNumber(occ.peak.avg) : '—'}
          unit={occ?.peak ? 'people' : undefined}
          footer={
            occ?.peak ? (
              <div className="space-y-1.5">
                <p className="text-xs text-ink-3">
                  Hourly average,{' '}
                  <span className="font-mono text-ink-2">
                    {formatHour(occ.peak.utc, tz)}–{formatHour(occ.peak.utc + 3_600_000, tz)}
                  </span>
                </p>
                <ComparisonIndicator current={occ.peak.avg} previous={occ.peakPrev?.avg} />
              </div>
            ) : (
              <span className="text-xs text-ink-3">No occupancy recorded yet today</span>
            )
          }
        />
      </div>

      {/* Occupancy + activity */}
      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          title="Occupancy timeline"
          subtitle={`Average people on site per hour · ${hourRange}`}
          loading={occupancy.isLoading}
          error={occupancy.error && !occ ? occupancy.error : null}
          onRetry={occupancy.refetch}
          isEmpty={!occ?.buckets.length}
          emptyTitle="No occupancy data for today"
          emptyMessage="Hourly averages will appear once the site records activity."
          height={300}
          renderChart={() => <OccupancyChart buckets={occ.buckets} timeZone={occ.timezone} peak={occ.peak} />}
          renderTable={() => (
            <SimpleTable
              caption="Hourly average occupancy"
              rowKey={(r) => r.utc}
              rows={occ.buckets}
              columns={[
                { key: 'hour', label: 'Hour', render: (r) => `${formatHour(r.utc, occ.timezone)} – ${formatHour(r.utc + 3_600_000, occ.timezone)}` },
                { key: 'avg', label: 'Avg occupancy', align: 'right', render: (r) => formatNumber(r.avg, 1) },
              ]}
            />
          )}
        />
        <RecentActivity site={site} />
      </div>

      {/* Demographics + zones */}
      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          title="Demographics"
          subtitle={`Male vs female, hourly average · ${hourRange}`}
          loading={demographics.isLoading}
          error={demographics.error && !demo ? demographics.error : null}
          onRetry={demographics.refetch}
          isEmpty={!demo?.buckets.length}
          emptyTitle="No demographic data for today"
          emptyMessage="Male/female trends will appear once the site records activity."
          height={260}
          extra={
            <div className="space-y-4">
              <LiveGenderSplit siteId={site.siteId} />
              <SeriesLegend />
            </div>
          }
          renderChart={() => <DemographicsChart buckets={demo.buckets} timeZone={demo.timezone} />}
          renderTable={() => (
            <SimpleTable
              caption="Hourly male and female averages"
              rowKey={(r) => r.utc}
              rows={demo.buckets}
              columns={[
                { key: 'hour', label: 'Hour', render: (r) => `${formatHour(r.utc, demo.timezone)} – ${formatHour(r.utc + 3_600_000, demo.timezone)}` },
                { key: 'male', label: 'Male', align: 'right', render: (r) => formatNumber(r.male, 1) },
                { key: 'female', label: 'Female', align: 'right', render: (r) => formatNumber(r.female, 1) },
              ]}
            />
          )}
        />
        <LiveZones site={site} />
      </div>
    </div>
  );
}

/**
 * Current occupancy comes from `live_occupancy`. Until the first event for this site
 * arrives, show the latest hourly average from the REST API — explicitly labelled.
 * The sparkline re-uses today's hourly buckets already loaded for the occupancy chart.
 */
function LiveOccupancyCard({ siteId, occupancy, tz }) {
  const live = useLiveOccupancy(siteId);
  const trend = occupancy.data?.buckets?.map((b) => b.avg);
  const sparkline = <Sparkline values={trend} width={96} height={34} stroke="#8b83f7" />;
  if (live) {
    return (
      <KpiCard
        variant="night"
        label="Current occupancy"
        icon={UsersRound}
        value={formatNumber(live.siteOccupancy)}
        unit="people"
        aside={sparkline}
        badge={
          <Badge tone="live">
            <span className="relative flex size-1.5" aria-hidden="true">
              <span className="absolute inset-0 animate-live rounded-full bg-live text-live" />
              <span className="relative size-1.5 rounded-full bg-live" />
            </span>
            Live
          </Badge>
        }
        footer={<RelativeTime utc={live.ts} prefix="Updated " suffix=" via real-time feed" className="text-xs text-night-text" />}
      />
    );
  }
  const latest = occupancy.data?.latest;
  return (
    <KpiCard
      variant="night"
      label="Current occupancy"
      icon={UsersRound}
      loading={occupancy.isLoading}
      error={occupancy.error && !occupancy.data ? occupancy.error : null}
      value={latest ? formatNumber(latest.avg) : '—'}
      unit={latest ? 'people' : undefined}
      aside={sparkline}
      badge={latest && <Badge tone="night">Hourly average</Badge>}
      footer={
        <span className="text-xs text-night-text">
          {latest ? `Average since ${formatHour(latest.utc, tz)} · waiting for live feed` : 'Waiting for live feed'}
        </span>
      }
    />
  );
}

/** Live male/female split from the latest `live_occupancy` genderCount for this site. */
function LiveGenderSplit({ siteId }) {
  const live = useLiveOccupancy(siteId);
  if (live?.male == null || live?.female == null) {
    return <p className="text-xs text-ink-3">Live male/female split appears with the first real-time update.</p>;
  }
  return <GenderSplit male={live.male} female={live.female} caption="Currently on site (live)" />;
}

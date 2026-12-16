import { useMemo, useState } from 'react';
import { Building2, CalendarRange, Clock3, ListOrdered, RotateCw } from 'lucide-react';
import Button from '../components/common/Button';
import PageHeader from '../components/common/PageHeader';
import SiteGate from '../components/common/SiteGate';
import Skeleton from '../components/common/Skeleton';
import StatePanel from '../components/common/StatePanel';
import DateRangeFilter from '../components/tables/DateRangeFilter';
import EntriesTable from '../components/tables/EntriesTable';
import Pagination from '../components/tables/Pagination';
import { useApiQuery } from '../hooks/useApiQuery';
import { getEntryExit } from '../services/analyticsService';
import { presetRange } from '../utils/dateRanges';
import { formatNumber } from '../utils/format';
import { formatClock, formatDate, formatUtcOffset, zonedDateRangeToUtc, zonedDateString } from '../utils/time';

const DEFAULT_PAGE_SIZE = 50;

export default function CrowdEntries() {
  return <SiteGate>{(site) => <EntriesView key={site.siteId} site={site} />}</SiteGate>;
}

function EntriesView({ site }) {
  const tz = site.timezone;
  const [asOf, setAsOf] = useState(() => Date.now());
  const today = zonedDateString(asOf, tz);
  const [range, setRange] = useState(() => presetRange('today', today));
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const apiRange = useMemo(() => zonedDateRangeToUtc(range.from, range.to, tz, asOf), [range.from, range.to, tz, asOf]);
  const key = `entries:${site.siteId}:${apiRange.fromUtc}:${apiRange.toUtc}:${page}:${pageSize}`;

  const query = useApiQuery(
    key,
    async (signal) => {
      const res = await getEntryExit({ siteId: site.siteId, ...apiRange, pageNumber: page, pageSize }, { signal });
      if (res?.siteId && res.siteId !== site.siteId) throw new Error('Received records for a different site. Please retry.');
      return {
        records: Array.isArray(res?.records) ? res.records : [],
        totalRecords: Number(res?.totalRecords) || 0,
        totalPages: Number(res?.totalPages) || 0,
        pageNumber: Number(res?.pageNumber) || page,
      };
    },
    { keepPreviousData: true },
  );
  const data = query.data;

  const changeRange = (next) => {
    setRange(next);
    setPage(1);
  };
  const changePageSize = (size) => {
    setPageSize(size);
    setPage(1);
  };
  const refresh = () => {
    const now = Date.now();
    setAsOf(now);
    setPage(1);
    if (range.preset !== 'custom') setRange(presetRange(range.preset, zonedDateString(now, tz)));
    if (query.error) query.refetch();
  };

  const offset = formatUtcOffset(asOf, tz);
  const period =
    range.from === range.to
      ? formatDate(apiRange.fromUtc, tz)
      : `${formatDate(apiRange.fromUtc, tz)} – ${formatDate(apiRange.toUtc, tz)}`;
  const pageOutOfRange = data && data.totalPages > 0 && page > data.totalPages;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Crowd Entries"
        description="Every visit recorded at the site, with entry and exit times and dwell duration."
        actions={
          <Button variant="secondary" size="sm" icon={RotateCw} onClick={refresh} loading={query.isLoading || query.isPlaceholder}>
            Refresh
          </Button>
        }
      />

      {/* Summary strip */}
      <div
        className="card enter grid grid-cols-2 gap-px overflow-hidden bg-line xl:grid-cols-4"
        role="group"
        aria-label="Summary"
      >
        <Summary icon={Building2} label="Site" value={site.name} hint={`${tz} (${offset})`} />
        <Summary
          icon={ListOrdered}
          label="Visitor records"
          value={query.error && !data ? '—' : data && !query.isPlaceholder ? formatNumber(data.totalRecords) : null}
          hint="Entry–exit sessions in this period"
        />
        <Summary icon={CalendarRange} label="Period" value={period} hint="Calendar days in site time" />
        <Summary icon={Clock3} label="Results as of" value={<span className="font-mono">{formatClock(asOf, tz)}</span>} hint="Refresh to include newer entries" />
      </div>

      <section className="card enter overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <DateRangeFilter value={range} today={today} timeZoneLabel={offset} onChange={changeRange} />
        </div>

        {query.isLoading ? (
          <TableSkeleton />
        ) : query.error && !data ? (
          <StatePanel variant="error" title="Couldn’t load entries" message={query.error.message} onRetry={query.refetch} className="py-16" />
        ) : pageOutOfRange ? (
          <div className="flex flex-col items-center py-16 text-center">
            <p className="text-[15px] font-semibold text-ink">This page no longer exists</p>
            <Button variant="secondary" size="sm" className="mt-4" onClick={() => setPage(data.totalPages)}>
              Go to last page
            </Button>
          </div>
        ) : !data || data.totalRecords === 0 ? (
          <StatePanel
            title="No entries for this period"
            message={`No visits were recorded at ${site.name} for ${period}. Try a different date range.`}
            className="py-16"
          />
        ) : (
          <>
            <EntriesTable records={data.records} site={site} dimmed={query.isPlaceholder} />
            <Pagination
              page={page}
              totalPages={data.totalPages}
              totalRecords={data.totalRecords}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={changePageSize}
            />
          </>
        )}
      </section>
    </div>
  );
}

function Summary({ icon: Icon, label, value, hint }) {
  return (
    <div className="flex min-w-0 items-start gap-3 bg-surface p-4 sm:p-5">
      <span className="hidden size-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-ink-2 ring-1 ring-line ring-inset sm:flex">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="eyebrow">{label}</p>
        <div className="mt-1 truncate text-sm font-semibold tracking-tight text-ink tabular sm:text-[15px]">
          {value ?? <Skeleton className="mt-1 h-5 w-16" />}
        </div>
        {hint && <p className="mt-0.5 truncate text-xs text-ink-3">{hint}</p>}
      </div>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="space-y-2.5 px-5 py-5" aria-busy="true" aria-label="Loading entries">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="flex items-center gap-4">
          <Skeleton className="size-8 rounded-full" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="hidden h-4 w-24 sm:block" />
          <Skeleton className="hidden h-4 w-20 md:block" />
        </div>
      ))}
    </div>
  );
}

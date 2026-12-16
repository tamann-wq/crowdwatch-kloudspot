import { useCallback } from 'react';
import { getDemographics, getDwell, getFootfall, getOccupancy } from '../services/analyticsService';
import { previousDayWindow, todayRange } from '../utils/time';
import { isNum } from '../utils/format';
import { useApiQuery } from './useApiQuery';

const REFRESH_MS = 60_000;

const windows = (site) => {
  const today = todayRange(site.timezone, Date.now());
  return { today, yesterday: previousDayWindow(site.timezone, today) };
};

const peakOf = (buckets = []) =>
  buckets.reduce((best, b) => (isNum(b.avg) && b.avg > 0 && (!best || b.avg > best.avg) ? b : best), null);


export function useOverviewAnalytics(site) {
  const siteId = site?.siteId;

  const summary = useApiQuery(
    siteId && `summary:${siteId}`,
    async (signal) => {
      const { today, yesterday } = windows(site);
      const [ff, dw, ffPrev, dwPrev] = await Promise.all([
        getFootfall({ siteId, ...today }, { signal }),
        getDwell({ siteId, ...today }, { signal }),
        getFootfall({ siteId, ...yesterday }, { signal }),
        getDwell({ siteId, ...yesterday }, { signal }),
      ]);
      return {
        range: today,
        footfall: isNum(ff.footfall) ? ff.footfall : null,
        footfallPrev: isNum(ffPrev.footfall) && ffPrev.footfall > 0 ? ffPrev.footfall : null,
        avgDwell: dw.dwellRecords > 0 && isNum(dw.avgDwellMinutes) ? dw.avgDwellMinutes : null,
        dwellRecords: isNum(dw.dwellRecords) ? dw.dwellRecords : 0,
        avgDwellPrev: dwPrev.dwellRecords > 0 && isNum(dwPrev.avgDwellMinutes) ? dwPrev.avgDwellMinutes : null,
      };
    },
    { refetchInterval: REFRESH_MS },
  );

  const occupancy = useApiQuery(
    siteId && `occupancy:${siteId}`,
    async (signal) => {
      const { today, yesterday } = windows(site);
      const [cur, prev] = await Promise.all([
        getOccupancy({ siteId, ...today }, { signal }),
        getOccupancy({ siteId, ...yesterday }, { signal }),
      ]);
      const buckets = (cur.buckets ?? []).filter((b) => isNum(b.utc));
      return {
        timezone: cur.timezone || site.timezone,
        buckets,
        latest: buckets.at(-1) ?? null,
        peak: peakOf(buckets),
        peakPrev: peakOf(prev.buckets),
      };
    },
    { refetchInterval: REFRESH_MS },
  );

  const demographics = useApiQuery(
    siteId && `demographics:${siteId}`,
    async (signal) => {
      const { today } = windows(site);
      const res = await getDemographics({ siteId, ...today }, { signal });
      return {
        timezone: res.timezone || site.timezone,
        buckets: (res.buckets ?? []).filter((b) => isNum(b.utc)),
      };
    },
    { refetchInterval: REFRESH_MS },
  );

  const { refetch: r1 } = summary;
  const { refetch: r2 } = occupancy;
  const { refetch: r3 } = demographics;
  const refetchAll = useCallback(() => {
    r1();
    r2();
    r3();
  }, [r1, r2, r3]);

  const updatedAt = Math.min(...[summary, occupancy, demographics].map((q) => q.updatedAt ?? Infinity));

  return {
    summary,
    occupancy,
    demographics,
    refetchAll,
    isRefreshing: summary.isRefreshing || occupancy.isRefreshing || demographics.isRefreshing,
    staleError: [summary, occupancy, demographics].find((q) => q.isStale)?.error ?? null,
    updatedAt: Number.isFinite(updatedAt) ? updatedAt : null,
  };
}

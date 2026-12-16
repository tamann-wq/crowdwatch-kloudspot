import api from './api';

/** Shared request shape for every analytics endpoint: { siteId, fromUtc, toUtc } in UTC epoch ms. */
const post = async (path, body, signal) => (await api.post(path, body, { signal })).data;

/** → { siteId, fromUtc, toUtc, footfall } — count of entry events (not unique visitors). */
export const getFootfall = (range, { signal } = {}) => post('/api/analytics/footfall', range, signal);

/** → { siteId, fromUtc, toUtc, avgDwellMinutes, dwellRecords } */
export const getDwell = (range, { signal } = {}) => post('/api/analytics/dwell', range, signal);

/** → { siteId, fromUtc, toUtc, timezone, buckets: [{ utc, local, avg }] } — hourly averages. */
export const getOccupancy = (range, { signal } = {}) => post('/api/analytics/occupancy', range, signal);

/** → { siteId, fromUtc, toUtc, timezone, buckets: [{ utc, local, male, female }] } — hourly averages. */
export const getDemographics = (range, { signal } = {}) => post('/api/analytics/demographics', range, signal);

/**
 * → { siteId, fromUtc, toUtc, pageNumber, pageSize, totalRecords, totalPages, records: [...] }
 * pageNumber is 1-based.
 */
export const getEntryExit = ({ pageNumber = 1, pageSize = 50, ...range }, { signal } = {}) =>
  post('/api/analytics/entry-exit', { ...range, pageNumber, pageSize }, signal);

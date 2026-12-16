import api from './api';

/** GET /api/sites → [{ siteId, name, city, country, timezone, zones: [{ zoneId, name, securityLevel }] }] */
export async function getSites({ signal } = {}) {
  const { data } = await api.get('/api/sites', { signal });
  return Array.isArray(data) ? data : [];
}

import api from './api';

export async function getSites({ signal } = {}) {
  const { data } = await api.get('/api/sites', { signal });
  return Array.isArray(data) ? data : [];
}

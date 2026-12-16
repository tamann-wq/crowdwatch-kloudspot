import { useCallback, useMemo, useState } from 'react';
import { useApiQuery } from '../hooks/useApiQuery';
import { getSites } from '../services/sitesService';
import { SiteContext } from './siteContextObject';

const STORAGE_KEY = 'crowdwatch.site';

const readStoredSite = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

export function SiteProvider({ children }) {
  const query = useApiQuery('sites', (signal) => getSites({ signal }));
  const [selectedId, setSelectedId] = useState(readStoredSite);

  const sites = useMemo(() => query.data ?? [], [query.data]);
  const selectedSite = useMemo(
    () => sites.find((s) => s.siteId === selectedId) ?? sites[0] ?? null,
    [sites, selectedId],
  );

  const selectSite = useCallback((siteId) => {
    setSelectedId(siteId);
    try {
      window.localStorage.setItem(STORAGE_KEY, siteId);
    } catch {
      throw new Error('Unable to persist selected site in localStorage.');
    }
  }, []);

  const value = useMemo(
    () => ({
      sites,
      selectedSite,
      selectSite,
      isLoading: query.isLoading,
      error: query.error,
      retry: query.refetch,
    }),
    [sites, selectedSite, selectSite, query.isLoading, query.error, query.refetch],
  );

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

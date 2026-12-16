import { useContext } from 'react';
import { SiteContext } from '../context/siteContextObject';

export function useSites() {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSites must be used inside <SiteProvider>');
  return ctx;
}

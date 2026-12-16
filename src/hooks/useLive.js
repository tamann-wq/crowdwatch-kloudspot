import { useContext, useSyncExternalStore } from 'react';
import { SocketContext } from '../context/socketContextObject';

const EMPTY = Object.freeze([]);
const EMPTY_OBJ = Object.freeze({});

export function useSocketStatus() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocketStatus must be used inside <SocketProvider>');
  return { status: ctx.status, reconnect: ctx.reconnect };
}

function useLiveSelector(selector) {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('Live hooks must be used inside <SocketProvider>');
  return useSyncExternalStore(ctx.store.subscribe, () => selector(ctx.store.getState()));
}


export const useLiveOccupancy = (siteId) => useLiveSelector((s) => (siteId ? s.occupancy[siteId] : undefined));

export const useLiveZones = (siteId) => useLiveSelector((s) => (siteId && s.zones[siteId]) || EMPTY_OBJ);

export const useLiveAlerts = (siteId) => useLiveSelector((s) => (siteId && s.alerts[siteId]) || EMPTY);

/**
 * In-memory store for real-time Socket.IO data, keyed by siteId.
 * Events arrive for ALL sites; keeping each site's data separate means switching
 * sites never shows another site's numbers, and recent activity collected while the
 * app is open is available instantly. Consumed via useSyncExternalStore.
 */
export const MAX_ALERTS_PER_SITE = 50;

const isStr = (v) => typeof v === 'string' && v.length > 0;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export function createLiveStore() {
  let state = { occupancy: {}, zones: {}, alerts: {} };
  const listeners = new Set();
  const emit = () => listeners.forEach((l) => l());

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getState: () => state,

    /** live_occupancy: { ts, siteId, siteOccupancy, zoneId, zoneOccupancy, genderCount: { male, female } } */
    pushOccupancy(p) {
      if (!p || !isStr(p.siteId) || !isNum(p.siteOccupancy)) return;
      const ts = isNum(p.ts) ? p.ts : Date.now();
      const current = state.occupancy[p.siteId];
      if (current && current.ts > ts) return; // ignore out-of-order events
      const occupancy = {
        ts,
        siteOccupancy: p.siteOccupancy,
        male: isNum(p.genderCount?.male) ? p.genderCount.male : null,
        female: isNum(p.genderCount?.female) ? p.genderCount.female : null,
      };
      const zones = isStr(p.zoneId) && isNum(p.zoneOccupancy)
        ? { ...state.zones, [p.siteId]: { ...state.zones[p.siteId], [p.zoneId]: { ts, count: p.zoneOccupancy } } }
        : state.zones;
      state = { ...state, occupancy: { ...state.occupancy, [p.siteId]: occupancy }, zones };
      emit();
    },

    /** alert: { ts, eventId, direction, personId, personName, severity, zoneId, zoneName, siteId, siteName } */
    pushAlert(a) {
      if (!a || !isStr(a.siteId) || !isStr(a.eventId)) return;
      const list = state.alerts[a.siteId] ?? [];
      if (list.some((x) => x.eventId === a.eventId)) return; // de-duplicate (e.g. after reconnect)
      const alert = {
        eventId: a.eventId,
        ts: isNum(a.ts) ? a.ts : Date.now(),
        direction: a.direction === 'exit' ? 'exit' : 'entry',
        personName: a.personName || 'Unknown visitor',
        severity: ['low', 'medium', 'high'].includes(a.severity) ? a.severity : 'low',
        zoneId: a.zoneId ?? null,
        zoneName: a.zoneName ?? '',
        siteId: a.siteId,
        siteName: a.siteName ?? '',
      };
      state = { ...state, alerts: { ...state.alerts, [a.siteId]: [alert, ...list].slice(0, MAX_ALERTS_PER_SITE) } };
      emit();
    },
  };
}

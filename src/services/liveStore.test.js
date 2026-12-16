import { describe, expect, it, vi } from 'vitest';
import { createLiveStore, MAX_ALERTS_PER_SITE } from './liveStore';

const alert = (over = {}) => ({
  ts: 1000, eventId: 'e1', direction: 'entry', personName: 'A', severity: 'high',
  zoneId: 'z1', zoneName: 'Site A HIGH Zone', siteId: 'A', siteName: 'Site A', ...over,
});
const occ = (over = {}) => ({ ts: 1000, siteId: 'A', siteOccupancy: 10, zoneId: 'z1', zoneOccupancy: 4, genderCount: { male: 6, female: 4 }, ...over });

describe('liveStore', () => {
  it('keeps alerts per site, newest first', () => {
    const s = createLiveStore();
    s.pushAlert(alert({ eventId: 'a1', siteId: 'A' }));
    s.pushAlert(alert({ eventId: 'b1', siteId: 'B' }));
    s.pushAlert(alert({ eventId: 'a2', siteId: 'A' }));
    expect(s.getState().alerts.A.map((a) => a.eventId)).toEqual(['a2', 'a1']);
    expect(s.getState().alerts.B.map((a) => a.eventId)).toEqual(['b1']);
  });

  it('de-duplicates by eventId and does not notify for duplicates', () => {
    const s = createLiveStore();
    const listener = vi.fn();
    s.subscribe(listener);
    s.pushAlert(alert());
    s.pushAlert(alert());
    expect(s.getState().alerts.A).toHaveLength(1);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it(`caps each site at ${MAX_ALERTS_PER_SITE} alerts`, () => {
    const s = createLiveStore();
    for (let i = 0; i < MAX_ALERTS_PER_SITE + 10; i++) s.pushAlert(alert({ eventId: `e${i}` }));
    expect(s.getState().alerts.A).toHaveLength(MAX_ALERTS_PER_SITE);
    expect(s.getState().alerts.A[0].eventId).toBe(`e${MAX_ALERTS_PER_SITE + 9}`);
  });

  it('keeps other sites untouched (stable references for useSyncExternalStore)', () => {
    const s = createLiveStore();
    s.pushAlert(alert({ eventId: 'b1', siteId: 'B' }));
    const before = s.getState().alerts.B;
    s.pushAlert(alert({ eventId: 'a1', siteId: 'A' }));
    expect(s.getState().alerts.B).toBe(before);
  });

  it('normalises and validates alert payloads', () => {
    const s = createLiveStore();
    s.pushAlert({ siteId: 'A' }); // no eventId → ignored
    s.pushAlert(null);
    s.pushAlert(alert({ severity: 'weird', direction: 'exit', personName: '' }));
    expect(s.getState().alerts.A).toHaveLength(1);
    expect(s.getState().alerts.A[0]).toMatchObject({ severity: 'low', direction: 'exit', personName: 'Unknown visitor' });
  });

  it('stores live occupancy per site and zone, ignoring out-of-order events', () => {
    const s = createLiveStore();
    s.pushOccupancy(occ({ ts: 2000, siteOccupancy: 12 }));
    s.pushOccupancy(occ({ ts: 1500, siteOccupancy: 99 })); // older → ignored
    s.pushOccupancy(occ({ ts: 2500, siteId: 'B', siteOccupancy: 3 }));
    expect(s.getState().occupancy.A).toEqual({ ts: 2000, siteOccupancy: 12, male: 6, female: 4 });
    expect(s.getState().occupancy.B.siteOccupancy).toBe(3);
    expect(s.getState().zones.A.z1).toEqual({ ts: 2000, count: 4 });
  });

  it('ignores invalid occupancy payloads', () => {
    const s = createLiveStore();
    s.pushOccupancy({ siteId: 'A', siteOccupancy: 'many' });
    s.pushOccupancy({ siteOccupancy: 5 });
    expect(s.getState().occupancy).toEqual({});
  });
});

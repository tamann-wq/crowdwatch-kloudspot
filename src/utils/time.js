/**
 * Timezone-aware helpers built on Intl (no extra dependency).
 * All inputs are UTC epoch ms. Display strings are rendered in the *site's* IANA
 * timezone from those raw epochs — backend "local" strings are never trusted for display.
 */
const formatterCache = new Map();
const validZones = new Map();

export function safeTimeZone(tz) {
  if (!tz) return 'UTC';
  if (!validZones.has(tz)) {
    try {
      new Intl.DateTimeFormat('en-GB', { timeZone: tz });
      validZones.set(tz, true);
    } catch {
      validZones.set(tz, false);
    }
  }
  return validZones.get(tz) ? tz : 'UTC';
}

function formatter(tz, options) {
  const zone = safeTimeZone(tz);
  const key = `${zone}|${JSON.stringify(options)}`;
  if (!formatterCache.has(key)) {
    formatterCache.set(key, new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...options }));
  }
  return formatterCache.get(key);
}

const PARTS = { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' };

/** Wall-clock parts of a UTC instant in a timezone. */
function zonedParts(utc, tz) {
  const out = {};
  for (const { type, value } of formatter(tz, PARTS).formatToParts(new Date(utc))) {
    if (type !== 'literal') out[type] = Number(value);
  }
  return out;
}

/** Offset (ms) of `tz` from UTC at instant `utc`; e.g. Asia/Dubai → +4h. */
export function timeZoneOffsetMs(utc, tz) {
  const p = zonedParts(utc, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(utc / 1000) * 1000;
}

/** UTC epoch of 00:00 on calendar date y-m-d in `tz`. DST-safe. */
function zonedMidnight(year, month, day, tz) {
  const guess = Date.UTC(year, month - 1, day);
  const first = guess - timeZoneOffsetMs(guess, tz);
  const corrected = guess - timeZoneOffsetMs(first, tz);
  return corrected !== first ? corrected : first;
}

/** UTC epoch of local midnight (in `tz`) for the day containing `utc`. */
export function startOfZonedDay(utc, tz) {
  const p = zonedParts(utc, tz);
  return zonedMidnight(p.year, p.month, p.day, tz);
}

// ---- Calendar dates as "YYYY-MM-DD" strings (what <input type="date"> uses) ----
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const isDateString = (s) => DATE_RE.test(s ?? "");

/** The calendar date of `utc` in `tz`, e.g. "2026-12-15". */
export function zonedDateString(utc, tz) {
  const p = zonedParts(utc, tz);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/** Shift a "YYYY-MM-DD" date by n calendar days. */
export function addDays(dateStr, n) {
  const [, y, m, d] = dateStr.match(DATE_RE).map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/**
 * Inclusive calendar-date range in the site timezone → API range in UTC epoch ms.
 * from = 00:00 on `fromDate`, to = 23:59:59.999 on `toDate` (capped at `capUtc`, e.g. "as of").
 */
export function zonedDateRangeToUtc(fromDate, toDate, tz, capUtc) {
  const [, fy, fm, fd] = fromDate.match(DATE_RE).map(Number);
  const [, ty, tm, td] = addDays(toDate, 1).match(DATE_RE).map(Number);
  const fromUtc = zonedMidnight(fy, fm, fd, tz);
  const endUtc = zonedMidnight(ty, tm, td, tz) - 1;
  return { fromUtc, toUtc: capUtc != null ? Math.min(endUtc, capUtc) : endUtc };
}

/** Today so far, in the site's timezone: local midnight → now. */
export function todayRange(tz, now) {
  return { fromUtc: startOfZonedDay(now, tz), toUtc: now };
}

/** The same elapsed window on the previous local day (for like-for-like comparison). */
export function previousDayWindow(tz, { fromUtc, toUtc }) {
  const prevStart = startOfZonedDay(fromUtc - 1, tz);
  return { fromUtc: prevStart, toUtc: prevStart + (toUtc - fromUtc) };
}

export const formatHour = (utc, tz) => formatter(tz, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(utc);
export const formatClock = (utc, tz) =>
  formatter(tz, { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(utc);
export const formatDate = (utc, tz) => formatter(tz, { day: 'numeric', month: 'short', year: 'numeric' }).format(utc);
export const formatDateTime = (utc, tz) =>
  formatter(tz, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(utc);

/** "GMT+4", "GMT-8" … for labelling which clock the user is looking at. */
export function formatUtcOffset(utc, tz) {
  const mins = Math.round(timeZoneOffsetMs(utc, tz) / 60000);
  if (mins === 0) return 'UTC';
  const sign = mins > 0 ? '+' : '-';
  const h = Math.floor(Math.abs(mins) / 60);
  const m = Math.abs(mins) % 60;
  return `GMT${sign}${h}${m ? `:${String(m).padStart(2, '0')}` : ''}`;
}

/** "just now", "42s ago", "5m ago", "2h ago". */
export function formatRelative(utc, now) {
  const s = Math.max(0, Math.round((now - utc) / 1000));
  if (s < 5) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  return `${Math.floor(m / 60)}h ago`;
}

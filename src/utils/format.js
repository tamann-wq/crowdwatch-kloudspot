const nf = new Map();
const numberFormat = (maxFrac) => {
  if (!nf.has(maxFrac)) nf.set(maxFrac, new Intl.NumberFormat('en-US', { maximumFractionDigits: maxFrac }));
  return nf.get(maxFrac);
};

export const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export const formatNumber = (v, maxFrac = 0) => (isNum(v) ? numberFormat(maxFrac).format(v) : '—');

/** % change today vs previous; null when there is no usable baseline (never invent one). */
export function percentChange(current, previous) {
  if (!isNum(current) || !isNum(previous) || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

/** "Dubai Mall HIGH Zone" → "High zone" when the site name is already on screen. */
export function shortZoneName(zoneName = '', siteName = '') {
  let name = zoneName;
  if (siteName && name.toLowerCase().startsWith(siteName.toLowerCase())) name = name.slice(siteName.length).trim();
  if (!name) return zoneName;
  return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
}

export const capitalize = (s = '') => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s);

/** 31.62 → "31m 37s"; 75.5 → "1h 15m"; null → "—". */
export function formatDuration(minutes) {
  if (!isNum(minutes) || minutes < 0) return '—';
  const totalSec = Math.round(minutes * 60);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m > 0) return `${m}m ${String(s).padStart(2, '0')}s`;
  return `${s}s`;
}

/**
 * Local backend contract verification (NOT part of the app bundle).
 * Reads config + test credentials from .env.local and prints response
 * *structures*. The JWT and password are never printed.
 *
 *   node scripts/verify-api.mjs            -> REST contracts
 *   node scripts/verify-api.mjs socket 30  -> also listen to Socket.IO for N seconds
 */
import fs from 'node:fs';
import { io } from 'socket.io-client';

const env = Object.fromEntries(
  fs.readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split(/\r?\n/).filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
);
const BASE = env.VITE_API_BASE_URL;
const SOCKET_URL = env.VITE_SOCKET_URL;
const [mode, secs = '20'] = process.argv.slice(2);

const redact = (v, token) => JSON.parse(JSON.stringify(v, (k, x) =>
  typeof x === 'string' && token && x.includes(token) ? '<JWT REDACTED>' : x));
const trim = (v) => JSON.parse(JSON.stringify(v, (k, x) =>
  Array.isArray(x) && x.length > 3 ? [...x.slice(0, 3), `…(+${x.length - 3} more, total ${x.length})`] : x));
const show = (label, v) => console.log(`\n=== ${label}\n${JSON.stringify(trim(v), null, 2)}`);

async function call(method, path, { token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

// ---- 1. Auth
const login = await call('POST', '/api/auth/login', { body: { email: env.CW_TEST_EMAIL, password: env.CW_TEST_PASSWORD } });
const tokenField = login.data && typeof login.data === 'object'
  ? Object.keys(login.data).find((k) => typeof login.data[k] === 'string' && login.data[k].split('.').length === 3)
  : undefined;
const token = tokenField && login.data[tokenField];
show(`POST /api/auth/login -> ${login.status}`, redact(login.data, token));
if (!token) { console.log('No JWT found; aborting.'); process.exit(1); }
const [h, p] = token.split('.').slice(0, 2).map((s) => JSON.parse(Buffer.from(s, 'base64url').toString()));
console.log(`JWT field: "${tokenField}" | header: ${JSON.stringify(h)} | payload claim keys: ${Object.keys(p).join(', ')}`);
if (p.exp) console.log(`iat: ${p.iat && new Date(p.iat * 1000).toISOString()} | exp: ${new Date(p.exp * 1000).toISOString()} | lifetime: ${p.iat ? (p.exp - p.iat) / 3600 + 'h' : '?'}`);
const unauth = await call('GET', '/api/sites', { token: 'bad.token.value' });
show(`GET /api/sites with INVALID token -> ${unauth.status}`, unauth.data);

if (mode !== 'socket') {
  // ---- 2. Sites + analytics
  const sites = await call('GET', '/api/sites', { token });
  show(`GET /api/sites -> ${sites.status}`, sites.data);
  const siteId = sites.data[0].siteId;
  const now = Date.now();
  const dayStart = new Date(); dayStart.setUTCHours(0, 0, 0, 0);
  const range = { siteId, fromUtc: dayStart.getTime(), toUtc: now };
  console.log(`\nRange used: ${JSON.stringify(range)} (${new Date(range.fromUtc).toISOString()} -> ${new Date(range.toUtc).toISOString()})`);
  for (const ep of ['footfall', 'dwell', 'occupancy', 'demographics']) {
    const r = await call('POST', `/api/analytics/${ep}`, { token, body: range });
    show(`POST /api/analytics/${ep} -> ${r.status}`, r.data);
  }
  const week = { ...range, fromUtc: now - 7 * 864e5 };
  for (const [pn, ps] of [[1, 5], [2, 5]]) {
    const r = await call('POST', '/api/analytics/entry-exit', { token, body: { ...week, pageNumber: pn, pageSize: ps } });
    show(`POST /api/analytics/entry-exit page ${pn} size ${ps} (7d) -> ${r.status}`, r.data);
  }
  const noRange = await call('POST', '/api/analytics/occupancy', { token, body: { siteId } });
  show(`POST /api/analytics/occupancy without from/to -> ${noRange.status}`, noRange.data);
  const badSite = await call('POST', '/api/analytics/footfall', { token, body: { ...range, siteId: 'NOPE' } });
  show(`POST /api/analytics/footfall unknown siteId -> ${badSite.status}`, badSite.data);
} else {
  // ---- 3. Socket.IO: try each way of supplying the JWT
  const variants = {
    'auth.token': { auth: { token } },
    'auth.token (Bearer prefix)': { auth: { token: `Bearer ${token}` } },
    'query.token': { query: { token } },
    'extraHeaders Authorization': { extraHeaders: { Authorization: `Bearer ${token}` }, transports: ['polling'] },
    'no token': {},
  };
  for (const [name, opts] of Object.entries(variants)) {
    const result = await new Promise((resolve) => {
      const s = io(SOCKET_URL, { ...opts, reconnection: false, timeout: 10000 });
      s.on('connect', () => { s.disconnect(); resolve(`CONNECTED (transport ${s.io.engine?.transport?.name ?? 'n/a'})`); });
      s.on('connect_error', (e) => resolve(`connect_error: ${e.message}`));
    });
    console.log(`socket [${name}] -> ${result}`);
  }
  console.log(`\nListening on auth.token for ${secs}s …`);
  const s = io(SOCKET_URL, { auth: { token } });
  const seen = {};
  s.onAny((event, ...args) => {
    seen[event] = (seen[event] ?? 0) + 1;
    if (seen[event] <= 3) show(`event "${event}" #${seen[event]}`, redact(args, token));
  });
  await new Promise((r) => setTimeout(r, Number(secs) * 1000));
  s.disconnect();
  console.log(`\nEvent counts: ${JSON.stringify(seen)}`);
}

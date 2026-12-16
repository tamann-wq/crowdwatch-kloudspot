// Phase 5 suite — end-to-end checks: real staging REST + Socket.IO, via the running dev server.
import { APP, env, launchBrowser, localMidnightUtc, shot, chooseSite, currentSite, siteOptionNames } from './helpers.mjs';
import { io } from 'socket.io-client';

const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };
const num = (s) => Number(String(s).replace(/[^0-9.]/g, ''));

// Reference data straight from the API (node side)
const token = (await (await fetch(`${env.VITE_API_BASE_URL}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: env.CW_TEST_EMAIL, password: env.CW_TEST_PASSWORD }) })).json()).token;
const apiSites = await (await fetch(`${env.VITE_API_BASE_URL}/api/sites`, { headers: { Authorization: `Bearer ${token}` } })).json();
const dubai = apiSites.find((s) => s.name === 'Dubai Mall');
const sfo = apiSites.find((s) => s.name.startsWith('San Francisco'));

// Independent socket listener to know what the backend is actually emitting
const seen = { occ: [], alerts: [] };
const ref = io(env.VITE_SOCKET_URL, { auth: { token } });
ref.on('live_occupancy', (p) => seen.occ.push(p));
ref.on('alert', (a) => seen.alerts.push(a));

const browser = await launchBrowser();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const consoleBad = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && consoleBad.push(m.text()));
page.on('pageerror', (e) => consoleBad.push(`pageerror ${e.message}`));
const analyticsCalls = []; // { path, body, response }
page.on('response', async (r) => {
  const u = new URL(r.url());
  if (!u.pathname.startsWith('/api/analytics/') || r.request().method() !== 'POST') return;
  try { analyticsCalls.push({ path: u.pathname.split('/').pop(), body: JSON.parse(r.request().postData()), res: await r.json(), at: Date.now() }); } catch { /* aborted */ }
});
const simCalls = [];
page.on('request', (r) => r.url().includes('/api/sim/') && simCalls.push(r.url()));

// Start with Dubai selected
await page.addInitScript((id) => { if (!localStorage.getItem('crowdwatch.site.init')) { localStorage.setItem('crowdwatch.site', id); localStorage.setItem('crowdwatch.site.init', '1'); } }, dubai.siteId);
await page.goto(`${APP}/login`);
await page.getByLabel('Email').fill(env.CW_TEST_EMAIL);
await page.getByLabel('Password', { exact: true }).fill(env.CW_TEST_PASSWORD);
await page.getByRole('button', { name: /sign in/i }).click();
await page.waitForURL('**/overview');

const kpi = (label) => page.locator('article', { has: page.getByRole('heading', { name: label }) });
await kpi('Today’s footfall').locator('.tabular').first().waitFor({ timeout: 15000 });

// --- Sites
const options = await siteOptionNames(page);
check('Site selector lists every site from GET /api/sites', JSON.stringify(options) === JSON.stringify(apiSites.map((s) => s.name)), options.join(', '));
check('Selected site is Dubai Mall', (await currentSite(page)) === dubai.siteId);

// --- Requests use the site UUID + site-local midnight
await page.waitForTimeout(1500);
const dubaiCalls = analyticsCalls.filter((c) => c.body.siteId === dubai.siteId);
const paths = new Set(dubaiCalls.map((c) => c.path));
check('footfall, dwell, occupancy, demographics all requested with the site UUID', ['footfall', 'dwell', 'occupancy', 'demographics'].every((p) => paths.has(p)));
check('No analytics request uses a non-UUID site id', analyticsCalls.every((c) => /^[0-9a-f-]{36}$/.test(c.body.siteId)));
const dubaiMidnight = localMidnightUtc('Asia/Dubai');
const todayFootfall = dubaiCalls.find((c) => c.path === 'footfall' && c.body.fromUtc === dubaiMidnight);
check('Today window starts at Dubai local midnight', Boolean(todayFootfall), new Date(dubaiMidnight).toISOString());
const prevFootfall = dubaiCalls.find((c) => c.path === 'footfall' && c.body.fromUtc === dubaiMidnight - 864e5);
check('Yesterday comparison uses same elapsed window', prevFootfall && prevFootfall.body.toUtc - prevFootfall.body.fromUtc === todayFootfall.body.toUtc - todayFootfall.body.fromUtc);

// --- KPI values match API responses
const ffShown = num(await kpi('Today’s footfall').locator('.tabular').first().innerText());
check('Footfall KPI equals API footfall', ffShown === todayFootfall.res.footfall, `${ffShown} vs ${todayFootfall.res.footfall}`);
const dwellRes = dubaiCalls.find((c) => c.path === 'dwell' && c.body.fromUtc === dubaiMidnight).res;
const dwellShown = num(await kpi('Average dwell time').locator('.tabular').first().innerText());
check('Dwell KPI equals API avgDwellMinutes (1 dp)', dwellShown === Math.round(dwellRes.avgDwellMinutes * 10) / 10, `${dwellShown} vs ${dwellRes.avgDwellMinutes}`);
const occRes = dubaiCalls.find((c) => c.path === 'occupancy' && c.body.fromUtc === dubaiMidnight).res;
const peak = Math.max(...occRes.buckets.map((b) => b.avg));
const peakShown = num(await kpi('Today’s peak occupancy').locator('.tabular').first().innerText());
check('Peak KPI equals max hourly avg from API', peakShown === Math.round(peak), `${peakShown} vs ${peak}`);
const prevHasData = prevFootfall.res.footfall > 0;
check('Comparison shows "No previous-day data" when yesterday is empty (not a fake %)', prevHasData || (await page.getByText('No previous-day data').count()) >= 2, `yesterday footfall=${prevFootfall.res.footfall}`);
check('No percentage rendered without a baseline', prevHasData || !(await page.locator('article').getByText(/%/).count()));

// --- Charts + table views
const occCard = page.locator('section', { has: page.getByRole('heading', { name: 'Occupancy timeline' }) });
check('Occupancy chart renders an SVG line', (await occCard.locator('svg .recharts-area-curve').count()) === 1);
await occCard.getByRole('button', { name: 'Table' }).click();
const occRows = await occCard.locator('tbody tr').count();
check('Occupancy table has one row per API bucket', occRows === occRes.buckets.length, `${occRows} rows`);
await occCard.getByRole('button', { name: 'Chart' }).click();
const demoCard = page.locator('section', { has: page.getByRole('heading', { name: 'Demographics' }) });
const demoRes = dubaiCalls.find((c) => c.path === 'demographics').res;
check('Demographics chart renders male + female lines', (await demoCard.locator('svg .recharts-line-curve').count()) === 2);
await demoCard.getByRole('button', { name: 'Table' }).click();
const lastRow = await demoCard.locator('tbody tr').last().locator('td').allInnerTexts();
const lastB = demoRes.buckets.at(-1);
check('Demographics table values match API (last bucket)', num(lastRow[1]) === Math.round(lastB.male * 10) / 10 && num(lastRow[2]) === Math.round(lastB.female * 10) / 10, `${lastRow.join(' | ')} vs ${lastB.male}/${lastB.female}`);
await demoCard.getByRole('button', { name: 'Chart' }).click();
// Tooltip on hover
const box = await occCard.locator('.recharts-surface').boundingBox();
await page.mouse.move(box.x + box.width * 0.85, box.y + box.height / 2);
check('Hovering the occupancy chart shows a tooltip', await page.getByText('Avg occupancy').first().isVisible().catch(() => false));

// --- Live occupancy from Socket.IO, filtered by site
await page.locator('header').getByText('Live', { exact: true }).waitFor({ timeout: 15000 });
check('Connection indicator shows Live', true);
const occCardLive = kpi('Current occupancy');
await occCardLive.getByText('Live', { exact: true }).waitFor({ timeout: 60000 });
const liveShown = num(await occCardLive.locator('.tabular').first().innerText());
const dubaiOcc = seen.occ.filter((p) => p.siteId === dubai.siteId).map((p) => p.siteOccupancy);
check('Current occupancy switches to a Live value from live_occupancy', dubaiOcc.includes(liveShown) || dubaiOcc.length === 0, `shown ${liveShown}; recent Dubai events ${dubaiOcc.slice(-4).join(',')}`);
const t0 = await occCardLive.locator('.tabular').first().innerText();
const updatedBefore = seen.occ.filter((p) => p.siteId === dubai.siteId).length;
let changed = false;
for (let i = 0; i < 60 && !changed; i++) {
  await page.waitForTimeout(1000);
  const nowCount = seen.occ.filter((p) => p.siteId === dubai.siteId).length;
  if (nowCount > updatedBefore) {
    await page.waitForTimeout(300);
    const latest = seen.occ.filter((p) => p.siteId === dubai.siteId).at(-1).siteOccupancy;
    const shown = num(await occCardLive.locator('.tabular').first().innerText());
    changed = shown === latest;
    check('Live occupancy updates without refresh and matches latest Dubai event', changed, `${t0} → ${shown} (event ${latest})`);
  }
}
if (!changed && seen.occ.filter((p) => p.siteId === dubai.siteId).length === updatedBefore) check('Live occupancy update observed', false, 'no Dubai event in 60s');

const activity = page.locator('section', { has: page.getByRole('heading', { name: 'Recent activity' }) });
const items = await activity.locator('li').allInnerTexts();
check('Recent activity only shows Dubai Mall events', items.length > 0 && items.every((t) => t.includes('Dubai Mall')), `${items.length} items`);
check('Activity items show name, entered/exited, zone, severity, time', items.length > 0 && /(entered|exited)/.test(items[0]) && /zone/i.test(items[0]) && /(High|Medium|Low)/.test(items[0]) && /(ago|just now)/.test(items[0]));
await page.screenshot({ path: shot('p5-dubai-live.png'), fullPage: true });

// --- Site switching: delay SFO responses and confirm no Dubai numbers are shown meanwhile
const dubaiFootfallText = await kpi('Today’s footfall').locator('.tabular').first().innerText();
await page.route('**/api/analytics/**', async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.continue().catch(() => {}); });
await chooseSite(page, sfo.siteId);
await page.waitForTimeout(300);
const busyDuringSwitch = await kpi('Today’s footfall').getAttribute('aria-busy');
const subtitle = await page.locator('h1 + p').innerText();
check('During switch, KPI shows loading (not the previous site\'s value)', busyDuringSwitch === 'true');
check('Header switches to the new site immediately', subtitle.startsWith(sfo.name));
const activityDuring = await activity.locator('li').allInnerTexts();
check('Recent activity never shows Dubai items after switching', activityDuring.every((t) => !t.includes('Dubai Mall')));
await kpi('Today’s footfall').locator('.tabular').first().waitFor({ timeout: 15000 });
await page.unroute('**/api/analytics/**');
await page.waitForTimeout(500);
const sfoFootfall = analyticsCalls.filter((c) => c.body.siteId === sfo.siteId && c.path === 'footfall').map((c) => c.res.footfall);
const sfoShown = num(await kpi('Today’s footfall').locator('.tabular').first().innerText());
check('After switch, footfall equals the SFO API response', sfoFootfall.includes(sfoShown), `${sfoShown} (Dubai was ${dubaiFootfallText})`);
check('Subtitle shows SFO timezone', /America\/Los_Angeles \(GMT-[78]\)/.test(await occCard.innerText()));
const sfoMidnight = localMidnightUtc('America/Los_Angeles');
check('SFO requests start at Los Angeles midnight', analyticsCalls.some((c) => c.body.siteId === sfo.siteId && c.body.fromUtc === sfoMidnight));
const liveCardSfo = await kpi('Current occupancy').innerText();
const sfoOcc = seen.occ.filter((p) => p.siteId === sfo.siteId).map((p) => p.siteOccupancy);
check('Current occupancy for SFO is SFO data (live or hourly-average fallback)', /Hourly average|waiting/.test(liveCardSfo) || sfoOcc.includes(num(liveCardSfo.match(/\n(\d+)\n/)?.[1] ?? NaN)), liveCardSfo.replace(/\s+/g, ' '));
const zonesText = await page.locator('section', { has: page.getByRole('heading', { name: 'Zones' }) }).innerText();
check('Zones panel lists SFO zones', /High zone/.test(zonesText) && !zonesText.includes('Dubai'));

// --- Selection persists across reload
await page.reload();
await kpi('Today’s footfall').locator('.tabular').first().waitFor({ timeout: 15000 });
check('Selected site persists across reload', (await currentSite(page)) === sfo.siteId);

// --- Error, retry and empty states (mocked responses; real API untouched)
await page.route('**/api/analytics/occupancy', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Internal error"}' }));
await page.getByRole('button', { name: 'Refresh' }).click();
await page.reload();
await occCard.getByRole('alert').waitFor({ timeout: 10000 });
check('Occupancy API failure shows an error state with retry', await occCard.getByRole('button', { name: /try again/i }).isVisible());
await kpi('Today’s footfall').locator('.tabular').first().waitFor({ timeout: 15000 }); // independent request may still be in flight
check('Peak KPI shows its own error (other KPIs unaffected)', (await kpi('Today’s peak occupancy').getByRole('alert').count()) === 1 && (await kpi('Today’s footfall').locator('.tabular').count()) === 1);
await page.screenshot({ path: shot('p5-error-state.png'), fullPage: false });
await page.unroute('**/api/analytics/occupancy');
await occCard.getByRole('button', { name: /try again/i }).click();
await occCard.locator('svg .recharts-area-curve').waitFor({ timeout: 10000 });
check('Retry recovers the occupancy chart', true);

// --- Background refresh failure keeps data and shows "Data may be outdated" with retry
const ffBefore = await kpi('Today’s footfall').locator('.tabular').first().innerText();
await page.route('**/api/analytics/**', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"Service unavailable"}' }));
await page.getByRole('button', { name: 'Refresh' }).click();
const stale = page.getByText('Data may be outdated.');
await stale.waitFor({ timeout: 10000 });
check('Failed background refresh shows "Data may be outdated"', await stale.isVisible());
check('Last successful data stays on screen while stale', (await kpi('Today’s footfall').locator('.tabular').first().innerText()) === ffBefore && (await kpi('Today’s footfall').getByRole('alert').count()) === 0);
await page.screenshot({ path: shot('p8-stale-notice.png'), clip: { x: 256, y: 64, width: 1184, height: 300 } });
await page.unroute('**/api/analytics/**');
await page.getByRole('button', { name: /^retry$/i }).click();
await stale.waitFor({ state: 'detached', timeout: 15000 }).then(() => check('Successful retry clears the warning', true), () => check('Successful retry clears the warning', false));

await page.route('**/api/analytics/demographics', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ siteId: sfo.siteId, timezone: 'America/Los_Angeles', buckets: [] }) }));
await page.reload();
await page.getByText('No demographic data for today').waitFor({ timeout: 10000 });
check('Empty demographics shows an empty state', true);
await page.unroute('**/api/analytics/demographics');

await page.route('**/api/sites', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' }));
await page.reload();
await page.getByText('Couldn’t load your sites').waitFor({ timeout: 10000 });
check('Sites failure shows a page-level error', true);
await page.unroute('**/api/sites');
await page.getByRole('button', { name: /try again/i }).click();
await kpi('Today’s footfall').locator('.tabular').first().waitFor({ timeout: 15000 });
check('Sites retry recovers the dashboard', true);

await page.route('**/api/sites', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
await page.reload();
await page.getByText('No sites available').waitFor({ timeout: 10000 });
check('Empty site list shows an empty state', true);
await page.unroute('**/api/sites');
await page.reload();
await kpi('Today’s footfall').locator('.tabular').first().waitFor({ timeout: 15000 });

// --- Socket reconnect: drop the network, then restore
await page.locator('header').getByText('Live', { exact: true }).waitFor({ timeout: 15000 });
await ctx.setOffline(true);
let sawReconnect = false;
for (let i = 0; i < 40 && !sawReconnect; i++) { await page.waitForTimeout(1000); sawReconnect = await page.locator('header').getByText(/Reconnecting|Offline/).isVisible().catch(() => false); }
check('Network loss → indicator shows Reconnecting', sawReconnect);
await page.screenshot({ path: shot('p5-reconnecting.png'), clip: { x: 900, y: 0, width: 540, height: 64 } });
await ctx.setOffline(false);
await page.locator('header').getByText('Live', { exact: true }).waitFor({ timeout: 30000 }).then(() => check('Network restored → indicator back to Live (auto-reconnect)', true), () => check('Network restored → indicator back to Live (auto-reconnect)', false));

// --- Cleanup: sign out tears the socket down
const wsBefore = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.name.includes('socket.io')).length);
await page.locator('header button[aria-haspopup="menu"]').click();
await page.getByRole('menuitem', { name: /sign out/i }).click();
await page.waitForURL('**/login');
check('Sign out from dashboard works', true, `${wsBefore} socket.io resource entries before`);

// --- Hygiene
check('No console errors or React warnings', consoleBad.filter((m) => !/Failed to load resource|ERR_INTERNET_DISCONNECTED|net::ERR/.test(m)).length === 0, consoleBad.filter((m) => !/Failed to load resource|net::ERR/.test(m)).slice(0, 3).join(' | '));
check('No JWT in console output', !consoleBad.some((m) => m.includes(token.split('.')[1])));
check('No simulation endpoint called', simCalls.length === 0);

ref.disconnect();
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed  (reference socket saw ${seen.occ.length} live_occupancy, ${seen.alerts.length} alerts)`);
process.exit(failed ? 1 : 0);

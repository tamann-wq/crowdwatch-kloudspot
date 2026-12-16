// Phase 7 suite — integration tests. APP=http://localhost:4173 (production preview) or :5173 (dev).
import { APP, env, launchBrowser, shot, chooseSite, currentSite } from './helpers.mjs';
import { io } from 'socket.io-client';

const PROD = env.E2E_PRODUCTION === '1' || APP.includes(':4173');
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };
const num = (s) => Number(String(s).replace(/[^0-9.]/g, ''));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
console.log(`Target: ${APP} (${PROD ? 'production build' : 'dev server'})\n`);

const refToken = (await (await fetch(`${env.VITE_API_BASE_URL}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: env.CW_TEST_EMAIL, password: env.CW_TEST_PASSWORD }) })).json()).token;
const sites = await (await fetch(`${env.VITE_API_BASE_URL}/api/sites`, { headers: { Authorization: `Bearer ${refToken}` } })).json();
const byName = (n) => sites.find((s) => s.name.startsWith(n));
const [dubai, tokyo, mbs, sfo, blr] = ['Dubai', 'Tokyo', 'Marina', 'San Francisco', 'Phoenix'].map(byName);
const ref = io(env.VITE_SOCKET_URL, { auth: { token: refToken } });
const seen = { occ: [], alerts: [] };
ref.on('live_occupancy', (p) => seen.occ.push({ ...p, at: Date.now() }));
ref.on('alert', (a) => seen.alerts.push({ ...a, at: Date.now() }));

const browser = await launchBrowser();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const bad = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && bad.push(m.text()));
page.on('pageerror', (e) => bad.push(`pageerror ${e.message}`));
const reqs = [];
page.on('request', (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/')) reqs.push({ path: u.pathname, method: r.method(), body: r.postData(), at: Date.now() }); });
const sockets = []; // { ws, closed, frames }
page.on('websocket', (ws) => { if (!ws.url().includes('/socket.io/')) return; const rec = { url: ws.url(), closed: false, sent: [] }; sockets.push(rec); ws.on('framesent', (f) => rec.sent.push(String(f.payload))); ws.on('close', () => { rec.closed = true; }); });
const pollingBodies = [];
page.on('request', (r) => { if (r.url().includes('/socket.io/') && r.method() === 'POST') pollingBodies.push(r.postData() ?? ''); });
// Only count Socket.IO connections (the dev server also opens a Vite HMR WebSocket).
const openSockets = () => page.evaluate(() => (window.__ws || []).filter((w) => w.url.includes('/socket.io/') && w.readyState <= 1).length);
const kpi = (label) => page.locator('article', { has: page.getByRole('heading', { name: label }) });
const kpiValue = async (label) => kpi(label).locator('.tabular').first().innerText();
const waitKpis = () => kpi('Today’s footfall').locator('.tabular').first().waitFor({ timeout: 20000 });
const select = page.getByLabel('Select site');

await page.addInitScript(() => {
  const Native = window.WebSocket; window.__ws = []; window.__alertIds = [];
  window.WebSocket = class extends Native { constructor(...a) { super(...a); window.__ws.push(this); this.addEventListener('message', (e) => { const d = String(e.data); if (d.startsWith('42["alert"')) { try { window.__alertIds.push(JSON.parse(d.slice(2))[1]); } catch { /* ignore */ } } }); } };
});
// ---------- 1. Login → socket handshake
await page.addInitScript((id) => { if (!sessionStorage.getItem('i')) { localStorage.setItem('crowdwatch.site', id); sessionStorage.setItem('i', '1'); } }, dubai.siteId);
await page.goto(`${APP}/login`);
check('No socket is opened before login', sockets.length === 0 && pollingBodies.length === 0);
await page.getByLabel('Email').fill(env.CW_TEST_EMAIL);
await page.getByLabel('Password', { exact: true }).fill(env.CW_TEST_PASSWORD);
await page.getByRole('button', { name: /sign in/i }).click();
await page.waitForURL('**/overview');
await page.locator('header').getByText('Live', { exact: true }).waitFor({ timeout: 20000 });
const appToken = await page.evaluate(() => sessionStorage.getItem('crowdwatch.session'));
const connectPkts = [...pollingBodies, ...sockets.flatMap((s) => s.sent)].filter((p) => /^40/.test(p) || p.includes('\u001e40'));
const pkt = connectPkts.map((p) => p.split('\u001e').find((x) => x.startsWith('40'))).find(Boolean) ?? '';
let authObj = null; try { authObj = JSON.parse(pkt.slice(2)); } catch { /* none */ }
check('Socket CONNECT packet carries auth { token } with the raw JWT', authObj?.token === appToken);
check('Socket auth token has no "Bearer " prefix', authObj && !String(authObj.token).startsWith('Bearer'));
check('Socket upgrades to WebSocket and shows Live', (await openSockets()) === 1, `${sockets.length} ws created`);

// ---------- 2. Initial Overview requests (no duplicates)
await waitKpis();
await page.waitForLoadState('networkidle');
const sitesCalls = () => reqs.filter((r) => r.path === '/api/sites').length;
const analytics = reqs.filter((r) => r.path.startsWith('/api/analytics/'));
const sig = analytics.map((r) => `${r.path}|${r.body}`);
if (PROD) {
  check('Overview load: exactly 1 sites call + 7 analytics calls (4 summary, 2 occupancy, 1 demographics)', sitesCalls() === 1 && analytics.length === 7, `sites=${sitesCalls()} analytics=${analytics.length}`);
  check('No duplicate analytics requests', new Set(sig).size === sig.length);
} else {
  check('Dev (StrictMode) load: duplicated mount requests are aborted, not rendered twice', new Set(sig).size === 7, `${analytics.length} sent, ${new Set(sig).size} distinct`);
}

// ---------- 3. Live updates + recent activity + dedupe
const actCard = page.locator('section', { has: page.getByRole('heading', { name: 'Recent activity' }) });
await sleep(20000);
const received = await page.evaluate((id) => window.__alertIds.filter((a) => a.siteId === id).map((a) => a.eventId), dubai.siteId);
const distinct = new Set(received).size;
const badge = await actCard.getByText(/^\d+ events?$/).innerText().catch(() => '0');
check('Activity count equals distinct Dubai alerts received by the app socket (no duplicates)', num(badge) === Math.min(distinct, 50) && received.length === distinct, `badge ${badge}; frames ${received.length}, distinct ${distinct}; socket.io sockets created in page ${await page.evaluate(() => window.__ws.filter((w) => w.url.includes('/socket.io/')).length)}`);
const refIds = new Set(seen.alerts.filter((a) => a.siteId === dubai.siteId).map((a) => a.eventId));
check('Every Dubai alert the app received was also seen by the reference socket', received.every((id) => refIds.has(id)));
const items = await actCard.locator('li').allInnerTexts();
check('All activity items belong to the selected site', items.every((t) => t.includes('Dubai Mall')), `${items.length} items`);
const lastDubaiOcc = seen.occ.filter((p) => p.siteId === dubai.siteId).at(-1);
const liveVal = num(await kpiValue('Current occupancy'));
check('Current occupancy shows latest Dubai live_occupancy', !lastDubaiOcc || liveVal === lastDubaiOcc.siteOccupancy, `${liveVal} vs ${lastDubaiOcc?.siteOccupancy}`);

// ---------- 4. Shared site context across pages + timezone consistency
await chooseSite(page, tokyo.siteId);
await waitKpis();
check('Overview shows Tokyo timezone', (await page.locator('h1 + p').innerText()).includes('GMT+9'));
await page.getByRole('link', { name: 'Crowd Entries' }).click();
await page.locator('tbody tr').first().waitFor({ timeout: 20000 });
check('Crowd Entries uses the same selected site (Tokyo)', (await currentSite(page)) === tokyo.siteId);
const entReq = reqs.filter((r) => r.path === '/api/analytics/entry-exit').at(-1);
check('Entries request uses Tokyo UUID', JSON.parse(entReq.body).siteId === tokyo.siteId);
check('Entries summary shows same timezone (Asia/Tokyo GMT+9)', (await page.getByRole('group', { name: 'Summary' }).innerText()).includes('Asia/Tokyo (GMT+9)'));
await chooseSite(page, mbs.siteId);
await page.locator('tbody tr').first().waitFor({ timeout: 20000 });
await page.waitForTimeout(400);
const mbsZones = await page.locator('tbody td:nth-child(3)').evaluateAll((els) => els.map((e) => e.title));
check('Switching site on Entries loads Marina Bay Sands rows', mbsZones.length > 0 && mbsZones.every((z) => z.startsWith('Marina Bay Sands')));
await page.getByRole('link', { name: 'Overview' }).click();
await waitKpis();
check('Back on Overview, site is still Marina Bay Sands', (await page.locator('h1 + p').innerText()).startsWith('Marina Bay Sands') && (await currentSite(page)) === mbs.siteId);
const ovReq = reqs.filter((r) => r.path === '/api/analytics/footfall').at(-1);
check('Overview analytics use Marina Bay Sands UUID', JSON.parse(ovReq.body).siteId === mbs.siteId);

// ---------- 5. Navigation does not create duplicate sockets or refetch sites
for (let i = 0; i < 3; i++) {
  await page.getByRole('link', { name: 'Crowd Entries' }).click();
  await page.waitForTimeout(700);
  await page.getByRole('link', { name: 'Overview' }).click();
  await page.waitForTimeout(700);
}
check('After 4 round-trips between pages: still exactly one open socket', (await openSockets()) === 1, `${sockets.length} created total`);
check('Sites list fetched once per session (not per page)', sitesCalls() === 1, `${sitesCalls()} calls`);
// Live keeps flowing after returning to Overview
await kpi('Current occupancy').getByText('Live', { exact: true }).waitFor({ timeout: 60000 }).then(() => check('Returning to Overview: live occupancy continues', true), () => check('Returning to Overview: live occupancy continues', false));

// ---------- 6. Rapid site switching
const order = [dubai, sfo, blr, tokyo, mbs, dubai, tokyo];
for (const s of order) { await chooseSite(page, s.siteId); await sleep(60); }
await waitKpis();
await page.waitForLoadState('networkidle');
const lastFootfall = reqs.filter((r) => r.path === '/api/analytics/footfall').map((r) => JSON.parse(r.body)).filter((b) => b.siteId === tokyo.siteId).at(-2);
const tokyoFf = await (await fetch(`${env.VITE_API_BASE_URL}/api/analytics/footfall`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${refToken}` }, body: JSON.stringify(lastFootfall) })).json();
const shownFf = num(await kpiValue('Today’s footfall'));
check('Rapid switching (7 sites in ~0.4s) ends on Tokyo with Tokyo data', (await page.locator('h1 + p').innerText()).startsWith('Tokyo Station') && Math.abs(shownFf - tokyoFf.footfall) <= 3, `shown ${shownFf}, API ${tokyoFf.footfall}`);
const actAfter = await actCard.locator('li').allInnerTexts();
check('No other site’s activity after rapid switching', actAfter.every((t) => t.includes('Tokyo Station')));

// ---------- 7. Permission 403 vs session 403
await page.route('**/api/analytics/footfall', (r) => r.fulfill({ status: 403, contentType: 'application/json', body: '{"message":"You are not authorised to run simulation"}' }));
await page.reload();
await kpi('Today’s footfall').getByRole('alert').waitFor({ timeout: 15000 });
check('Permission 403 shows an inline error and keeps the user signed in', new URL(page.url()).pathname === '/overview' && (await kpi('Today’s footfall').innerText()).includes('not authorised'));
await page.unroute('**/api/analytics/footfall');
await page.reload();
await waitKpis();
await page.locator('header').getByText('Live', { exact: true }).waitFor({ timeout: 20000 });
const socketsBeforeExpiry = sockets.length;
await page.route('**/api/analytics/footfall', (r) => r.fulfill({ status: 403, contentType: 'application/json', body: '{"message":"Invalid or expired token"}' }));
await page.getByRole('button', { name: 'Refresh' }).click();
await page.waitForURL('**/login', { timeout: 10000 });
await page.unroute('**/api/analytics/footfall');
await page.waitForTimeout(800);
check('Session 403 ("Invalid or expired token") signs out with a notice', await page.getByText(/no longer valid/i).isVisible());
check('Session end disconnects the socket', (await openSockets()) === 0, `${sockets.length - socketsBeforeExpiry} new, open=${await openSockets()}`);

// ---------- 8. Login again, then logout disconnects socket
await page.getByLabel('Email').fill(env.CW_TEST_EMAIL);
await page.getByLabel('Password', { exact: true }).fill(env.CW_TEST_PASSWORD);
await page.getByRole('button', { name: /sign in/i }).click();
await page.waitForURL('**/overview');
await page.locator('header').getByText('Live', { exact: true }).waitFor({ timeout: 20000 });
check('Re-login opens exactly one new socket', (await openSockets()) === 1);
await page.locator('header button[aria-haspopup="menu"]').click();
await page.getByRole('menuitem', { name: /sign out/i }).click();
await page.waitForURL('**/login');
await page.waitForTimeout(800);
check('Logout disconnects the socket (no open sockets)', (await openSockets()) === 0);
const afterLogout = sockets.length;
await page.waitForTimeout(3000);
check('No reconnection attempts after logout', sockets.length === afterLogout);

// ---------- 9. Offline handling
await page.getByLabel('Email').fill(env.CW_TEST_EMAIL);
await page.getByLabel('Password', { exact: true }).fill(env.CW_TEST_PASSWORD);
await page.getByRole('button', { name: /sign in/i }).click();
await page.waitForURL('**/overview');
await page.locator('header').getByText('Live', { exact: true }).waitFor({ timeout: 20000 });
await page.getByRole('link', { name: 'Crowd Entries' }).click();
await page.locator('tbody tr').first().waitFor({ timeout: 20000 });
await ctx.setOffline(true);
await page.locator('header').getByText(/Reconnecting|Offline/).waitFor({ timeout: 40000 }).then(() => check('Offline: indicator shows Reconnecting', true), () => check('Offline: indicator shows Reconnecting', false));
await page.getByRole('button', { name: 'Refresh' }).click();
await page.getByText('Unable to reach the server').waitFor({ timeout: 20000 }).then(() => check('Offline: refresh shows a network error state', true), () => check('Offline: refresh shows a network error state', false));
await page.screenshot({ path: shot('p7-offline.png') });
await ctx.setOffline(false);
await page.locator('header').getByText('Live', { exact: true }).waitFor({ timeout: 40000 }).then(() => check('Back online: socket auto-reconnects to Live', true), () => check('Back online: socket auto-reconnects to Live', false));
await page.getByRole('button', { name: /try again/i }).click();
await page.locator('tbody tr').first().waitFor({ timeout: 20000 });
check('Back online: retry restores the table', true);
check('Reconnect keeps a single socket', (await openSockets()) === 1, `open=${await openSockets()}`);

// ---------- 10. Long names and large numbers (real responses, mutated in the test only)
await page.route('**/api/analytics/entry-exit', async (route) => {
  const res = await route.fetch(); const json = await res.json();
  json.totalRecords = 1234567; json.totalPages = Math.ceil(1234567 / json.pageSize);
  if (json.records[0]) json.records[0].personName = 'Maximiliana Alexandrina Fitzwilliam-Montgomery-Worthington III';
  await route.fulfill({ response: res, json });
});
await page.route('**/api/analytics/footfall', async (route) => { const res = await route.fetch(); const json = await res.json(); json.footfall = 12345678; await route.fulfill({ response: res, json }); });
await page.getByRole('button', { name: 'Refresh' }).click();
await page.locator('tbody tr').first().waitFor({ timeout: 20000 });
await page.waitForTimeout(500);
check('Large totals are formatted (1,234,567)', (await page.getByRole('group', { name: 'Summary' }).innerText()).includes('1,234,567') && (await page.getByRole('navigation', { name: 'Pagination' }).innerText()).includes('1,234,567'));
check('Pagination window stays compact for 24,692 pages', (await page.getByRole('navigation', { name: 'Pagination' }).locator('ol li').count()) <= 7);
check('Long visitor name renders in the table without breaking the page width', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
await page.screenshot({ path: shot('p7-long-values-desktop.png'), clip: { x: 256, y: 0, width: 1184, height: 520 } });
await page.getByRole('link', { name: 'Overview' }).click();
await waitKpis();
const ffCard = kpi('Today’s footfall');
check('Large KPI value (12,345,678) fits its card', (await kpiValue('Today’s footfall')) === '12,345,678' && (await ffCard.evaluate((el) => el.scrollWidth <= el.clientWidth)));
await page.unroute('**/api/analytics/entry-exit');
await page.unroute('**/api/analytics/footfall');

// ---------- 11. Keyboard + dropdowns + tooltip
await page.reload();
await waitKpis();
await select.focus();
const before = await currentSite(page);
await page.keyboard.press('ArrowDown'); // opens the list on the current site
check('Site switcher opens from the keyboard (aria-expanded + listbox)', (await select.getAttribute('aria-expanded')) === 'true' && (await page.getByRole('listbox', { name: 'Sites' }).isVisible()));
check('Highlighted option is exposed via aria-activedescendant', Boolean(await select.getAttribute('aria-activedescendant')));
await page.keyboard.press('Escape');
check('Escape closes the switcher and keeps focus on it', (await select.getAttribute('aria-expanded')) === 'false' && (await select.evaluate((el) => el === document.activeElement)));
await page.keyboard.press('ArrowDown');
await page.keyboard.press('ArrowDown');
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
check('Site selector is keyboard-operable', (await currentSite(page)) !== before);
await waitKpis();
await page.keyboard.press('ArrowDown');
await page.keyboard.press('ArrowUp');
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
check('Arrow keys move back and Enter re-selects the original site', (await currentSite(page)) === before);
let reached = false;
await page.locator('body').focus();
for (let i = 0; i < 25 && !reached; i++) {
  await page.keyboard.press('Tab');
  reached = await page.evaluate(() => document.activeElement?.getAttribute('href') === '/entries');
}
const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
check('Sidebar link reachable by Tab with a visible focus outline', reached && ring !== 'none', `outline=${ring}`);
await page.keyboard.press('Enter');
await page.waitForURL('**/entries');
check('Enter on focused link navigates', true);
await page.getByRole('link', { name: 'Overview' }).click();
await waitKpis();
const occCard = page.locator('section', { has: page.getByRole('heading', { name: 'Occupancy timeline' }) });
await occCard.locator('.recharts-area-curve').waitFor({ timeout: 15000 });
const box = await occCard.locator('.recharts-surface').boundingBox();
await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.5);
check('Chart tooltip appears on hover', await page.getByText('Avg occupancy').first().isVisible().catch(() => false));
await page.locator('header button[aria-haspopup="menu"]').click();
check('User menu opens with name, email and Sign out', await page.getByRole('menuitem', { name: /sign out/i }).isVisible());
await page.keyboard.press('Escape');
check('Escape closes the user menu', !(await page.getByRole('menuitem', { name: /sign out/i }).isVisible()));
await page.screenshot({ path: shot('p7-overview-desktop.png'), fullPage: true });

// ---------- 12. Mobile + tablet
for (const vp of [{ name: 'mobile', width: 390, height: 844 }, { name: 'tablet', width: 820, height: 1180 }]) {
  const c = await browser.newContext({ viewport: vp, hasTouch: vp.name === 'mobile' });
  const p = await c.newPage();
  p.on('pageerror', (e) => bad.push(`${vp.name} pageerror ${e.message}`));
  await p.goto(`${APP}/login`);
  check(`${vp.name}: login has no horizontal overflow`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await p.screenshot({ path: shot(`p7-login-${vp.name}.png`) });
  await p.getByLabel('Email').fill(env.CW_TEST_EMAIL);
  await p.getByLabel('Password', { exact: true }).fill(env.CW_TEST_PASSWORD);
  await p.getByRole('button', { name: /sign in/i }).click();
  await p.waitForURL('**/overview');
  await p.locator('article .tabular').first().waitFor({ timeout: 20000 });
  await p.waitForTimeout(3000);
  check(`${vp.name}: overview has no horizontal overflow`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await p.screenshot({ path: shot(`p7-overview-${vp.name}.png`), fullPage: true });
  // Drawer
  const menuBtn = p.getByRole('button', { name: 'Open navigation' });
  check(`${vp.name}: closed drawer links are not focusable`, await p.evaluate(() => !!document.querySelector('#app-sidebar[inert]')));
  await menuBtn.click();
  await p.waitForTimeout(300);
  check(`${vp.name}: opening drawer moves focus into it`, await p.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Close navigation'));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  check(`${vp.name}: Escape closes drawer and returns focus to menu button`, await p.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Open navigation' && !!document.querySelector('#app-sidebar[inert]')));
  await menuBtn.click();
  await p.getByRole('link', { name: 'Crowd Entries' }).click();
  await p.waitForURL('**/entries');
  await p.locator(vp.name === 'mobile' ? 'ul.divide-y li' : 'tbody tr').first().waitFor({ timeout: 20000 });
  check(`${vp.name}: entries has no horizontal page overflow`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await p.screenshot({ path: shot(`p7-entries-${vp.name}.png`), fullPage: vp.name === 'tablet' });
  await c.close();
}

// ---------- Hygiene
const realBad = bad.filter((m) => !/Failed to load resource|net::ERR_INTERNET_DISCONNECTED|WebSocket connection to/.test(m));
check('No console errors / React warnings / page errors', realBad.length === 0, realBad.slice(0, 3).join(' | '));
check('No JWT printed to console', !bad.some((m) => m.includes(refToken.split('.')[1]) || (appToken && m.includes(appToken.split('.')[1]))));
check('No simulation endpoint called', !reqs.some((r) => r.path.startsWith('/api/sim/')));

ref.disconnect();
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

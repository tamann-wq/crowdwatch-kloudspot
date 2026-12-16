// Phase 6 suite — end-to-end checks for Crowd Entries against real staging data.
import { APP, env, launchBrowser, localMidnightUtc, shot, chooseSite, chooseMenuOption } from './helpers.mjs';

const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };

const token = (await (await fetch(`${env.VITE_API_BASE_URL}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: env.CW_TEST_EMAIL, password: env.CW_TEST_PASSWORD }) })).json()).token;
const sites = await (await fetch(`${env.VITE_API_BASE_URL}/api/sites`, { headers: { Authorization: `Bearer ${token}` } })).json();
const dubai = sites.find((s) => s.name === 'Dubai Mall');
const tokyo = sites.find((s) => s.name === 'Tokyo Station');

// Independent expectations (not using app code)
const clock = (utc, tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(utc);
const dur = (m) => { if (m == null) return '—'; const t = Math.round(m * 60), h = Math.floor(t / 3600), mm = Math.floor((t % 3600) / 60), s = t % 60; return h ? `${h}h ${String(mm).padStart(2, '0')}m` : mm ? `${mm}m ${String(s).padStart(2, '0')}s` : `${s}s`; };

const browser = await launchBrowser();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const bad = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && bad.push(m.text()));
page.on('pageerror', (e) => bad.push(`pageerror ${e.message}`));
const calls = [];
page.on('request', (r) => { if (r.url().endsWith('/api/analytics/entry-exit')) calls.push({ body: JSON.parse(r.postData()), at: Date.now() }); });
const responses = [];
page.on('response', async (r) => { if (r.url().endsWith('/api/analytics/entry-exit') && r.status() === 200) { try { responses.push({ body: JSON.parse(r.request().postData()), res: await r.json() }); } catch { /* aborted */ } } });
const simCalls = [];
page.on('request', (r) => r.url().includes('/api/sim/') && simCalls.push(r.url()));
const lastCall = () => calls.at(-1).body;
const settle = async () => { await page.waitForTimeout(150); await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]')); await page.waitForLoadState('networkidle'); };
const resFor = async (pred) => { for (let i = 0; i < 100; i++) { const hit = responses.filter((x) => pred(x.body)).at(-1); if (hit) return hit.res; await new Promise((r) => setTimeout(r, 100)); } return undefined; };
const rows = page.locator('tbody tr');
const firstName = () => rows.first().locator('td').first().innerText();

await page.addInitScript((id) => { if (!sessionStorage.getItem('init')) { localStorage.setItem('crowdwatch.site', id); sessionStorage.setItem('init', '1'); } }, dubai.siteId);
await page.goto(`${APP}/login`);
await page.getByLabel('Email').fill(env.CW_TEST_EMAIL);
await page.getByLabel('Password', { exact: true }).fill(env.CW_TEST_PASSWORD);
await page.getByRole('button', { name: /sign in/i }).click();
await page.waitForURL('**/overview');
await page.getByRole('link', { name: 'Crowd Entries' }).click();
await page.waitForURL('**/entries');
await rows.first().waitFor({ timeout: 15000 });
await page.waitForTimeout(300);

// --- Request contract
const c1 = lastCall();
const dubaiMid = localMidnightUtc('Asia/Dubai');
check('Request uses Dubai site UUID', c1.siteId === dubai.siteId);
check('Default pageSize 50, pageNumber 1', c1.pageSize === 50 && c1.pageNumber === 1);
check('Default range = today from Dubai local midnight (not browser tz)', c1.fromUtc === dubaiMid, new Date(c1.fromUtc).toISOString());
check('Range end pinned to "as of" time (≈ now)', Math.abs(c1.toUtc - Date.now()) < 60_000);

const r1 = await resFor((b) => b.siteId === dubai.siteId && b.pageNumber === 1 && b.pageSize === 50);
check('Row count equals API records length', (await rows.count()) === r1.records.length, `${r1.records.length} rows, ${r1.totalRecords} total, ${r1.totalPages} pages`);
const summary = await page.getByRole('group', { name: 'Summary' }).innerText();
check('Visitor records summary equals totalRecords', summary.replace(/,/g, '').includes(String(r1.totalRecords)));
check('Pagination text uses totalRecords', (await page.getByRole('navigation', { name: 'Pagination' }).innerText()).replace(/,/g, '').includes(`1–50 of ${r1.totalRecords}`));

// --- Row values vs API records (first 10)
let rowMismatch = [];
for (let i = 0; i < Math.min(10, r1.records.length); i++) {
  const rec = r1.records[i];
  const cells = await rows.nth(i).locator('td').allInnerTexts();
  const exp = {
    name: rec.personName,
    gender: rec.gender ? rec.gender[0].toUpperCase() + rec.gender.slice(1) : '—',
    entry: clock(rec.entryUtc, 'Asia/Dubai'),
    exit: rec.exitUtc == null ? 'Still inside' : clock(rec.exitUtc, 'Asia/Dubai'),
    dwell: dur(rec.dwellMinutes),
    status: rec.exitUtc == null ? 'Inside' : 'Exited',
    sev: rec.severity[0].toUpperCase() + rec.severity.slice(1),
  };
  const ok = cells[0].includes(exp.name) && cells[1] === exp.gender && cells[3].startsWith(exp.entry) && cells[4].startsWith(exp.exit) && cells[5] === exp.dwell && cells[6].includes(exp.status) && cells[7].includes(exp.sev) && rec.zoneName.toLowerCase().endsWith(cells[2].toLowerCase());
  if (!ok) rowMismatch.push({ i, cells, exp });
}
check('First 10 rows match API: name, gender, zone, entry/exit (Dubai time), dwell, status, severity', rowMismatch.length === 0, rowMismatch.length ? JSON.stringify(rowMismatch[0]) : '');

// Gender + inside/exited coverage across the page
const genders = new Set(r1.records.map((r) => r.gender));
const shownGenders = new Set((await rows.locator('td:nth-child(2)').allInnerTexts()));
check('Gender values render as Male/Female', [...shownGenders].every((g) => ['Male', 'Female'].includes(g)), `API: ${[...genders].join(',')}`);
const insideIdx = r1.records.findIndex((r) => r.exitUtc == null);
const exitedIdx = r1.records.findIndex((r) => r.exitUtc != null);
if (insideIdx >= 0) {
  const t = await rows.nth(insideIdx).locator('td').allInnerTexts();
  check('Visitor still inside: "Still inside", dwell "—", status Inside', t[4] === 'Still inside' && t[5] === '—' && t[6].includes('Inside'));
} else check('Page has a visitor still inside (data-dependent)', false, 'none on page 1');
let exitedRow = exitedIdx;
let exitedRec = r1.records[exitedIdx];
if (exitedIdx < 0) {
  // Exits are usually on later pages (newest entries first) — check the last page.
  await page.getByRole('button', { name: 'Last page' }).click();
  await settle();
  await page.waitForTimeout(300);
  const rl = await resFor((b) => b.siteId === dubai.siteId && b.pageNumber === r1.totalPages && b.pageSize === 50);
  exitedRow = rl.records.findIndex((r) => r.exitUtc != null);
  exitedRec = rl.records[exitedRow];
}
if (exitedRec) {
  const t = await rows.nth(exitedRow).locator('td').allInnerTexts();
  check('Exited visitor: exit time + formatted dwell + status Exited', t[4].startsWith(clock(exitedRec.exitUtc, 'Asia/Dubai')) && t[5] === dur(exitedRec.dwellMinutes) && t[6].includes('Exited'), `${t[4].split('\n')[0]} · ${t[5]} (dwellMinutes ${exitedRec.dwellMinutes})`);
  const localIsUtc = exitedRec.entryLocal.endsWith(new Date(exitedRec.entryUtc).toISOString().slice(11, 19));
  console.log(`INFO  entryLocal "${exitedRec.entryLocal}" for entryUtc ${new Date(exitedRec.entryUtc).toISOString()} → ${localIsUtc ? 'is UTC, NOT Dubai local (confirms we must format from entryUtc)' : 'differs from UTC'}; UI shows ${clock(exitedRec.entryUtc, 'Asia/Dubai')} Dubai time`);
} else check('Exited visitor found', false);
await page.screenshot({ path: shot('p6-entries-desktop.png'), fullPage: true });

// --- Pagination
if (await page.getByRole('button', { name: 'First page' }).isEnabled()) await page.getByRole('button', { name: 'First page' }).click();
await page.waitForTimeout(200);
await settle();
const prev = page.getByRole('button', { name: 'Previous' });
const next = page.getByRole('button', { name: 'Next' });
check('Previous disabled on page 1', await prev.isDisabled());
const p1First = await firstName();
await next.click();
await settle();
check('Next requests pageNumber 2', lastCall().pageNumber === 2);
const r2 = await resFor((b) => b.siteId === dubai.siteId && b.pageNumber === 2 && b.pageSize === 50);
check('Page 2 shows API page-2 records', (await firstName()).includes(r2.records[0].personName) && !(await firstName()).includes(p1First) || r2.records[0].personName === r1.records[0].personName, `${r2.records[0].personName}`);
check('Same pinned toUtc across pages (stable pagination)', calls.filter((c) => c.body.siteId === dubai.siteId).every((c) => c.body.toUtc === c1.toUtc));
check('aria-current marks page 2', (await page.getByRole('navigation', { name: 'Pagination' }).locator('[aria-current="page"]').innerText()) === '2');
await page.getByRole('button', { name: 'Last page' }).click();
await settle();
check('Last page requests totalPages and disables Next', lastCall().pageNumber === r1.totalPages && (await next.isDisabled()));

// --- Rapid page changes with out-of-order responses
await page.getByRole('button', { name: 'First page' }).click();
await settle();
await page.route('**/api/analytics/entry-exit', async (route) => {
  const pn = JSON.parse(route.request().postData()).pageNumber;
  await new Promise((r) => setTimeout(r, pn === 2 ? 2500 : pn === 3 ? 1500 : 300)); // older requests answer LAST
  await route.continue().catch(() => {});
});
await next.click(); await next.click(); await next.click();
await page.waitForTimeout(3500);
await page.unroute('**/api/analytics/entry-exit');
const r4 = await resFor((b) => b.siteId === dubai.siteId && b.pageNumber === 4 && b.pageSize === 50);
check('Rapid Next×3 with out-of-order responses ends on page 4 data', (await page.getByRole('navigation', { name: 'Pagination' }).locator('[aria-current="page"]').innerText()) === '4' && (await firstName()).includes(r4.records[0].personName));

// --- Page size
await chooseMenuOption(page, 'Rows', '100');
await settle();
check('Page size 100 → request pageSize 100 and page resets to 1', lastCall().pageSize === 100 && lastCall().pageNumber === 1);
check('Shows up to 100 rows', (await rows.count()) === Math.min(100, r1.totalRecords));
await chooseMenuOption(page, 'Rows', '50');
await settle();

// --- Date ranges (site timezone)
await next.click(); await next.click();
await settle();
await page.getByRole('button', { name: 'Yesterday' }).click();
await page.waitForTimeout(1500);
const y = lastCall();
check('Yesterday = previous Dubai calendar day, page reset to 1', y.fromUtc === dubaiMid - 864e5 && y.toUtc === dubaiMid - 1 && y.pageNumber === 1, `${new Date(y.fromUtc).toISOString()} → ${new Date(y.toUtc).toISOString()}`);
const yRes = await resFor((b) => b.fromUtc === y.fromUtc && b.siteId === dubai.siteId);
if (yRes.totalRecords === 0) {
  check('Empty range shows empty state', await page.getByText('No entries for this period').isVisible());
  await page.screenshot({ path: shot('p6-empty.png') });
} else check('Yesterday has records (rendered)', (await rows.count()) > 0);
await page.getByRole('button', { name: 'Last 7 days' }).click();
await page.waitForTimeout(1500);
const w = lastCall();
check('Last 7 days starts 6 Dubai days before today', w.fromUtc === dubaiMid - 6 * 864e5);
// Custom: invalid then valid
const fromInput = page.getByLabel('From');
const toInput = page.getByLabel('To', { exact: true });
const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dubai' }).format(new Date());
await fromInput.fill(todayStr);
await page.waitForTimeout(1200);
const nCalls = calls.length;
await toInput.fill(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dubai' }).format(new Date(Date.now() - 864e5)));
await page.waitForTimeout(600);
check('Custom range with start after end shows an error and sends no request', (await page.getByText('Start date must be on or before end date.').isVisible()) && calls.length === nCalls);
await toInput.fill(todayStr);
await page.waitForTimeout(1500);
check('Valid custom range (today–today) requests Dubai midnight → as-of', lastCall().fromUtc === dubaiMid && lastCall().pageNumber === 1);
check('Custom range clears preset selection', (await page.locator('[aria-pressed="true"]').count()) === 0);

// --- Refresh moves "as of"
const before = lastCall().toUtc;
await page.waitForTimeout(1100);
await page.getByRole('button', { name: 'Refresh' }).click();
await page.waitForTimeout(1500);
check('Refresh re-pins toUtc to a newer as-of time', lastCall().toUtc > before);

// --- Site switch: from page 3 to Tokyo, with slow responses; no Dubai rows visible meanwhile
await page.getByRole('button', { name: 'Today' }).click();
await page.waitForTimeout(1200);
await page.getByRole('button', { name: 'Page 3', exact: true }).click();
await settle();
await page.route('**/api/analytics/entry-exit', async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.continue().catch(() => {}); });
await chooseSite(page, tokyo.siteId);
await page.waitForTimeout(400);
const zonesDuring = await page.locator('tbody td:nth-child(3)').evaluateAll((els) => els.map((e) => e.title));
check('While Tokyo loads, no Dubai rows are shown', zonesDuring.every((t) => !t.includes('Dubai')), `${zonesDuring.length} rows visible during load`);
await rows.first().waitFor({ timeout: 15000 });
await page.unroute('**/api/analytics/entry-exit');
await page.waitForTimeout(300);
const tk = lastCall();
check('Tokyo request: Tokyo UUID, page 1, Tokyo local midnight', tk.siteId === tokyo.siteId && tk.pageNumber === 1 && tk.fromUtc === localMidnightUtc('Asia/Tokyo'));
const tkZones = await page.locator('tbody td:nth-child(3)').evaluateAll((els) => els.map((e) => e.title));
check('Tokyo rows all belong to Tokyo zones', tkZones.length > 0 && tkZones.every((t) => t.startsWith('Tokyo Station')));
const tkRes = await resFor((b) => b.siteId === tokyo.siteId && b.pageNumber === 1);
check('Tokyo entry times shown in Asia/Tokyo', (await rows.first().locator('td').nth(3).innerText()).startsWith(clock(tkRes.records[0].entryUtc, 'Asia/Tokyo')));
check('Summary shows Tokyo timezone', (await page.getByRole('group', { name: 'Summary' }).innerText()).includes('Asia/Tokyo (GMT+9)'));

// --- Error + retry
await page.route('**/api/analytics/entry-exit', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Upstream failure"}' }));
await page.getByRole('button', { name: 'Refresh' }).click();
await page.getByText('Couldn’t load entries').waitFor({ timeout: 10000 });
check('API failure shows error state with message', await page.getByText('Upstream failure').isVisible());
await page.screenshot({ path: shot('p6-error.png') });
await page.unroute('**/api/analytics/entry-exit');
await page.getByRole('button', { name: /try again/i }).click();
await rows.first().waitFor({ timeout: 15000 });
check('Retry recovers the table', true);

// --- Loading skeleton on first load
await page.route('**/api/analytics/entry-exit', async (route) => { await new Promise((r) => setTimeout(r, 1200)); await route.continue().catch(() => {}); });
await page.reload();
await page.getByLabel('Loading entries').waitFor({ timeout: 8000 });
check('First load shows a loading skeleton', true);
await rows.first().waitFor({ timeout: 15000 });
await page.unroute('**/api/analytics/entry-exit');

// --- Mobile cards
const m = await browser.newContext({ viewport: { width: 390, height: 844 } });
const mp = await m.newPage();
await mp.addInitScript((id) => localStorage.setItem('crowdwatch.site', id), dubai.siteId);
await mp.goto(`${APP}/login`);
await mp.getByLabel('Email').fill(env.CW_TEST_EMAIL);
await mp.getByLabel('Password', { exact: true }).fill(env.CW_TEST_PASSWORD);
await mp.getByRole('button', { name: /sign in/i }).click();
await mp.waitForURL('**/overview');
await mp.goto(`${APP}/entries`);
await mp.locator('ul.divide-y li').first().waitFor({ timeout: 15000 });
check('Mobile renders card list (table hidden)', (await mp.locator('table').isHidden()) && (await mp.locator('ul.divide-y li').count()) > 0);
check('Mobile has no horizontal overflow', await mp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
await mp.screenshot({ path: shot('p6-entries-mobile.png'), fullPage: false });
await m.close();

check('No console errors / React warnings', bad.filter((x) => !/Failed to load resource/.test(x)).length === 0, bad.slice(0, 3).join(' | '));
check('No simulation endpoint called', simCalls.length === 0);
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

// Phase 4 suite — end-to-end auth checks against the running dev server + real staging API.
// Credentials come from the project's .env.local; they and the JWT are never printed.
import { APP, env, launchBrowser, shot } from './helpers.mjs';

const KEY = 'crowdwatch.session';
const results = [];
const check = (name, ok, detail = '') => { results.push({ ok, name }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };

const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const forge = (expSec) => `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: 'x', email: 'forged@example.com', name: 'Forged User', role: 'user', iat: expSec - 3600, exp: expSec })}.invalidsignature`;

const browser = await launchBrowser();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const consoleLines = [];
page.on('console', (m) => consoleLines.push(`${m.type()}: ${m.text()}`));
page.on('pageerror', (e) => consoleLines.push(`pageerror: ${e.message}`));
let loginCalls = 0;
page.on('request', (r) => { if (r.url().endsWith('/api/auth/login')) loginCalls++; });
const simCalls = [];
page.on('request', (r) => { if (r.url().includes('/api/sim/')) simCalls.push(r.url()); });

const path = () => new URL(page.url()).pathname;
const email = page.getByLabel('Email');
const password = page.getByLabel('Password', { exact: true });
const submit = page.getByRole('button', { name: /sign in/i });
const storage = () => page.evaluate((k) => ({ s: sessionStorage.getItem(k), l: localStorage.getItem(k) }), KEY);

// 1. Protected route redirect
await page.goto(`${APP}/overview`);
await page.waitForURL('**/login');
check('Unauthenticated /overview redirects to /login', path() === '/login');
await page.screenshot({ path: shot('01-login-desktop.png') });

// 2. Missing-field validation (no request sent)
await submit.click();
const emailErr = await page.getByText('Enter your email address.').isVisible();
const pwErr = await page.getByText('Enter your password.').isVisible();
check('Empty submit shows both field errors', emailErr && pwErr);
check('Empty submit sends no login request', loginCalls === 0);
check('Focus moves to first invalid field', await email.evaluate((el) => el === document.activeElement));
await page.screenshot({ path: shot('02-login-validation.png') });

await email.fill('not-an-email');
check('Invalid email format flagged live after first submit', await page.getByText(/valid email address/).isVisible());
await email.fill(env.CW_TEST_EMAIL);
check('Email error clears once valid', !(await page.getByText(/valid email address|Enter your email/).count()));

// 3. Password toggle
await password.fill('abc');
await page.getByRole('button', { name: 'Show password' }).click();
const shown = await password.getAttribute('type');
await page.getByRole('button', { name: 'Hide password' }).click();
check('Show/hide password toggles input type', shown === 'text' && (await password.getAttribute('type')) === 'password');

// 4. Wrong password
await password.fill('definitely-wrong-password');
await submit.click();
await page.getByRole('alert').filter({ hasText: /incorrect email or password/i }).waitFor({ timeout: 15000 });
check('Wrong password shows inline error', true);
check('Wrong password stays on /login and clears password', path() === '/login' && (await password.inputValue()) === '');
check('No token stored after failed login', !Object.values(await storage()).some(Boolean));
await page.screenshot({ path: shot('03-login-wrong-password.png') });

// 5. Loading state + successful login (session storage, not persisted)
await password.fill(env.CW_TEST_PASSWORD);
await page.route('**/api/auth/login', async (route) => { await new Promise((r) => setTimeout(r, 800)); await route.continue(); });
await submit.click();
await page.getByRole('button', { name: /signing in/i }).waitFor({ timeout: 3000 });
check('Button shows loading state and is disabled', await page.getByRole('button', { name: /signing in/i }).isDisabled());
await page.waitForURL('**/overview', { timeout: 15000 });
await page.unroute('**/api/auth/login');
check('Successful login redirects to /overview', path() === '/overview');
const userName = await page.locator('header button[aria-haspopup="menu"]').innerText();
check('Header shows user from JWT claims', /user/i.test(userName), `menu text: "${userName.replace(/\s+/g, ' ')}"`);
let st = await storage();
check('Token in sessionStorage only (keep-signed-in unchecked)', Boolean(st.s) && !st.l);
await page.screenshot({ path: shot('04-overview-desktop.png') });

// 6. Refresh keeps session
await page.reload();
await page.waitForLoadState('networkidle');
check('Refresh with valid token stays on /overview', path() === '/overview');

// 7. Authenticated user visiting /login is redirected
await page.goto(`${APP}/login`);
await page.waitForURL('**/overview');
check('Authenticated /login redirects to /overview', path() === '/overview');

// 8. Nav to Crowd Entries
await page.getByRole('link', { name: 'Crowd Entries' }).click();
check('Sidebar navigation works', path() === '/entries');

// 9. API: permission 403 must NOT log out (mocked — sim endpoints are never called)
await page.route('**/api/sites', (route) => route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ message: 'You are not authorised to run simulation' }) }));
const permResult = await page.evaluate(async () => {
  const { default: api } = await import('/src/services/api.js');
  try { await api.get('/api/sites'); return 'resolved'; } catch (e) { return { status: e.status, forbidden: e.isForbidden, session: e.isSessionError }; }
});
await page.unroute('**/api/sites');
await page.waitForTimeout(300);
check('Permission 403 is reported as forbidden, not a session error', permResult.forbidden === true && permResult.session === false);
check('Permission 403 keeps the user signed in', path() === '/entries' && Boolean((await storage()).s));

// 10. API: real authenticated call succeeds with Bearer header
const sitesOk = await page.evaluate(async () => {
  const { default: api } = await import('/src/services/api.js');
  const { data } = await api.get('/api/sites');
  return Array.isArray(data) && data.length;
});
check('Authenticated API call sends Bearer token (real /api/sites)', sitesOk > 0, `${sitesOk} sites`);

// 11. API: server rejects token (real staging 403 "Invalid or expired token") → logout + notice
await page.evaluate(([k, t]) => sessionStorage.setItem(k, t), [KEY, forge(Math.floor(Date.now() / 1000) + 3600)]);
const invalidResult = await page.evaluate(async () => {
  const { default: api } = await import('/src/services/api.js');
  try { await api.get('/api/sites'); return 'resolved'; } catch (e) { return { status: e.status, session: e.isSessionError, msg: e.message }; }
});
await page.waitForURL('**/login', { timeout: 5000 });
check('Real 403 "Invalid or expired token" is a session error', invalidResult.status === 403 && invalidResult.session === true, invalidResult.msg);
check('Invalid session → redirected to /login and storage cleared', path() === '/login' && !Object.values(await storage()).some(Boolean));
check('Session notice shown on login', await page.getByText(/no longer valid/i).waitFor({ timeout: 5000 }).then(() => true, () => false));
await page.screenshot({ path: shot('05-login-session-notice.png') });

// 12. Expired token on page load → discarded
await page.evaluate(([k, t]) => sessionStorage.setItem(k, t), [KEY, forge(Math.floor(Date.now() / 1000) - 60)]);
await page.goto(`${APP}/overview`);
await page.waitForURL('**/login');
check('Expired stored token on refresh → /login, token cleared', path() === '/login' && !Object.values(await storage()).some(Boolean));

// 13. Token that expires while the app is open → auto sign-out with notice
await page.evaluate(([k, t]) => sessionStorage.setItem(k, t), [KEY, forge(Math.floor(Date.now() / 1000) + 14)]); // 14s - 10s skew window → treated valid ~4s
// Since Phase 5 the layout calls /api/sites, which would reject the forged token as invalid first.
// Mock it so this step isolates the client-side expiry timer.
await page.route('**/api/sites', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
await page.goto(`${APP}/entries`);
const startedOn = path();
await page.waitForURL('**/login', { timeout: 20000 });
check('Live expiry timer signs the user out', startedOn === '/entries' && path() === '/login');
check('Expiry notice shown', await page.getByText(/session has expired/i).isVisible());
await page.unroute('**/api/sites');

// 14. Deep link return + "keep me signed in" → localStorage
await email.fill(env.CW_TEST_EMAIL);
await password.fill(env.CW_TEST_PASSWORD);
await page.getByLabel(/keep me signed in/i).check();
await submit.click();
await page.waitForURL('**/entries', { timeout: 15000 });
check('After re-login user returns to the page they were on (/entries)', path() === '/entries');
st = await storage();
check('"Keep me signed in" persists token in localStorage only', Boolean(st.l) && !st.s);

// 15. New tab shares persisted session
const page2 = await ctx.newPage();
await page2.goto(`${APP}/overview`);
await page2.waitForLoadState('networkidle');
check('Persisted session restored in a new tab', new URL(page2.url()).pathname === '/overview');

// 16. Logout via user menu, then protected navigation
await page.locator('header button[aria-haspopup="menu"]').click();
await page.screenshot({ path: shot('06-user-menu.png') });
await page.getByRole('menuitem', { name: /sign out/i }).click();
await page.waitForURL('**/login');
check('Sign out returns to /login and clears storage', path() === '/login' && !Object.values(await storage()).some(Boolean));
check('Manual sign-out shows no expiry notice', !(await page.getByText(/session/i).count()));
await page2.waitForURL('**/login', { timeout: 5000 }).catch(() => {});
check('Sign out propagates to other tab', new URL(page2.url()).pathname === '/login');
await page.goBack();
await page.waitForTimeout(400);
check('Back button after sign out cannot reach protected page', path() === '/login');
await page.goto(`${APP}/entries`);
await page.waitForURL('**/login');
check('Direct protected URL after sign out → /login', path() === '/login');

// 17. Mobile layout
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const mp = await m.newPage();
await mp.goto(`${APP}/login`);
await mp.screenshot({ path: shot('07-login-mobile.png') });
await mp.getByLabel('Email').fill(env.CW_TEST_EMAIL);
await mp.getByLabel('Password', { exact: true }).fill(env.CW_TEST_PASSWORD);
await mp.getByRole('button', { name: /sign in/i }).click();
await mp.waitForURL('**/overview', { timeout: 15000 });
const sidebarHidden = await mp.locator('#app-sidebar').evaluate((el) => el.getBoundingClientRect().right <= 0);
await mp.getByRole('button', { name: 'Open navigation' }).click();
await mp.waitForTimeout(300);
const sidebarShown = await mp.locator('#app-sidebar').evaluate((el) => el.getBoundingClientRect().left >= 0);
check('Mobile: sidebar hidden by default and opens as drawer', sidebarHidden && sidebarShown);
await mp.screenshot({ path: shot('08-mobile-drawer.png') });
await mp.getByRole('link', { name: 'Crowd Entries' }).click();
await mp.waitForTimeout(300);
check('Mobile: drawer closes after navigating', await mp.locator('#app-sidebar').evaluate((el) => el.getBoundingClientRect().right <= 0));
await m.close();

// 18. Hygiene
const token = await (async () => { const r = await fetch(`${env.VITE_API_BASE_URL}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: env.CW_TEST_EMAIL, password: env.CW_TEST_PASSWORD }) }); return (await r.json()).token; })();
const leaked = consoleLines.filter((l) => l.includes(env.CW_TEST_PASSWORD) || l.includes('eyJ') || (token && l.includes(token.split('.')[1])));
check('No password or JWT written to the console', leaked.length === 0);
const errs = consoleLines.filter((l) => /^(error|pageerror)/.test(l) && !/Failed to load resource/.test(l));
check('No uncaught page/console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
check('No simulation endpoint was called', simCalls.length === 0);

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);

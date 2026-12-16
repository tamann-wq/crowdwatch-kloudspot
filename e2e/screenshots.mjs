// Regenerates the README screenshots in docs/screenshots (requires staging access + a running app).
// Screens show synthetic simulator data from the staging backend.
// The signed-in account's display name is masked as PUBLIC_DISPLAY_NAME in the captured images only
// (a cosmetic DOM text replacement just before each capture; the app and its data are untouched).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP, env, launchBrowser } from './helpers.mjs';

const PUBLIC_DISPLAY_NAME = env.SCREENSHOT_DISPLAY_NAME || 'CrowdWatch Demo';

/** Replace the signed-in user's name and initials (read from the session token) in the rendered page. */
async function maskUserName(page) {
  await page.evaluate((publicName) => {
    const raw = sessionStorage.getItem('crowdwatch.session') || localStorage.getItem('crowdwatch.session');
    if (!raw) return;
    const b64 = raw.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))));
    const initials = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
    const swaps = [[claims.name, publicName], [initials(claims.name || ''), initials(publicName)]].filter(([a]) => a);
    // Only the top bar (user menu) — never visitor names or initials in the page content.
    const root = document.querySelector('main')?.previousElementSibling ?? document.querySelector('header');
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (const [from, to] of swaps) if (node.nodeValue.trim() === from) node.nodeValue = node.nodeValue.replace(from, to);
    }
  }, PUBLIC_DISPLAY_NAME);
}

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });
const browser = await launchBrowser();

async function capture(viewport, shots) {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: 1 })).newPage();
  await page.goto(`${APP}/login`);
  if (shots.login) await page.screenshot({ path: path.join(OUT, shots.login) });
  await page.getByLabel('Email').fill(env.CW_TEST_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(env.CW_TEST_PASSWORD);
  await page.keyboard.press('Enter');
  await page.waitForURL('**/overview');
  await page.locator('article .tabular').first().waitFor({ timeout: 20000 });
  await page.getByText('Live', { exact: true }).first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(15000); // let live activity accumulate
  if (viewport.width > 800) {
    // Grow the viewport to the page height so the fixed sidebar spans the whole capture.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: viewport.width, height });
    await page.waitForTimeout(500);
  }
  await maskUserName(page);
  await page.screenshot({ path: path.join(OUT, shots.overview) });
  await page.setViewportSize(viewport);
  await page.goto(`${APP}/entries`);
  await page.locator(viewport.width < 768 ? 'ul.divide-y li' : 'tbody tr').first().waitFor({ timeout: 20000 });
  await maskUserName(page);
  await page.screenshot({ path: path.join(OUT, shots.entries) });
  await page.context().close();
}

await capture({ width: 1440, height: 900 }, { login: 'login.png', overview: 'overview.png', entries: 'crowd-entries.png' });
await capture({ width: 390, height: 844 }, { overview: 'overview-mobile.png', entries: 'crowd-entries-mobile.png' });
await browser.close();
console.log(`Saved screenshots to docs/screenshots: ${fs.readdirSync(OUT).join(', ')}`);

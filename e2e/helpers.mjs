/**
 * Shared setup for the staging end-to-end suites.
 *
 * Config comes from environment variables, falling back to the git-ignored .env.local:
 *   VITE_API_BASE_URL, VITE_SOCKET_URL   staging API / Socket.IO host
 *   CW_TEST_EMAIL, CW_TEST_PASSWORD      staging test account (never commit these)
 *   E2E_BASE_URL                         running app (default http://localhost:5173)
 *   E2E_BROWSER_CHANNEL                  optional: msedge | chrome (use an installed browser)
 *   E2E_HEADED=1                         show the browser window
 * Credentials and tokens are never printed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readEnvFile(file) {
  if (!fs.existsSync(file)) return {};
  return Object.fromEntries(
    fs.readFileSync(file, 'utf8').split(/\r?\n/)
      .filter((l) => l && !l.trimStart().startsWith('#') && l.includes('='))
      .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
  );
}

export const env = { ...readEnvFile(path.join(ROOT, '.env.local')), ...process.env };

const missing = ['VITE_API_BASE_URL', 'VITE_SOCKET_URL', 'CW_TEST_EMAIL', 'CW_TEST_PASSWORD'].filter((k) => !env[k]);
if (missing.length) {
  console.error(`Missing ${missing.join(', ')}. Set them in .env.local or the environment (see README → Testing).`);
  process.exit(2);
}

export const APP = (env.E2E_BASE_URL || 'http://localhost:5173').replace(/\/+$/, '');

const ARTIFACTS = path.join(ROOT, 'e2e', '.artifacts');
fs.mkdirSync(ARTIFACTS, { recursive: true });
/** Screenshot path inside e2e/.artifacts (git-ignored; may show staging data). */
export const shot = (name) => path.join(ARTIFACTS, name);

export const launchBrowser = () =>
  chromium.launch({ channel: env.E2E_BROWSER_CHANNEL || undefined, headless: env.E2E_HEADED !== '1' });

/** UTC epoch of today's local midnight in an IANA zone — independent of app code, DST-aware. */
export function localMidnightUtc(timeZone, now = new Date()) {
  const date = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const probe = Date.parse(`${date}T00:00:00Z`);
  const offset = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(new Date(probe)).find((p) => p.type === 'timeZoneName').value; // e.g. "GMT-08:00"
  const m = offset.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  const mins = m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0)) : 0;
  return probe - mins * 60_000;
}

// ---- Site switcher (custom combobox in the top bar) ----
const siteTrigger = (page) => page.getByRole('combobox', { name: 'Select site' });

/** Open the site switcher (if closed) and click the option for `siteId`, like a user would. */
export async function chooseSite(page, siteId) {
  const trigger = siteTrigger(page);
  if ((await trigger.getAttribute('aria-expanded')) !== 'true') await trigger.click();
  await page.locator(`[role="option"][data-value="${siteId}"]`).click();
}

/** The currently selected site id (exposed on the trigger as data-value). */
export const currentSite = (page) => siteTrigger(page).getAttribute('data-value');

/** Site names in the order the switcher lists them (opens, reads, closes). */
export async function siteOptionNames(page) {
  await siteTrigger(page).click();
  const names = await page.locator('[role="option"]').evaluateAll((els) => els.map((el) => el.dataset.name));
  await page.keyboard.press('Escape');
  return names;
}

/** Pick a value from a custom SelectMenu (combobox) by its accessible label, e.g. 'Rows'. */
export async function chooseMenuOption(page, label, value) {
  const trigger = page.getByRole('combobox', { name: label });
  if ((await trigger.getAttribute('aria-expanded')) !== 'true') await trigger.click();
  await page.getByRole('listbox', { name: label }).locator(`[role="option"][data-value="${value}"]`).click();
}

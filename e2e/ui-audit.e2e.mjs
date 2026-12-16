// UI audit suite — axe-core (WCAG 2.1 AA + best practices) and horizontal-overflow checks
// on Login, Overview and Crowd Entries at mobile, tablet and desktop widths.
import { createRequire } from 'node:module';
import { APP, env, launchBrowser, shot } from './helpers.mjs';

const require = createRequire(import.meta.url);
const AXE = require.resolve('axe-core/axe.min.js');
const WIDTHS = [320, 360, 390, 820, 1440];
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };

async function axe(page) {
  await page.addScriptTag({ path: AXE });
  return page.evaluate(async () =>
    (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] })).violations.map((v) => `${v.id} (${v.nodes.length})`),
  );
}
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

const browser = await launchBrowser();
for (const width of WIDTHS) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 800 ? 844 : 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`${APP}/login`);
  check(`${width}px login: no horizontal overflow`, await noOverflow(page));
  const loginAxe = await axe(page);
  check(`${width}px login: 0 axe violations`, loginAxe.length === 0, loginAxe.join(', '));

  await page.getByLabel('Email').fill(env.CW_TEST_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(env.CW_TEST_PASSWORD);
  await page.keyboard.press('Enter');
  await page.waitForURL('**/overview');
  await page.locator('article .tabular').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(4000); // let charts render and live data arrive
  check(`${width}px overview: no horizontal overflow`, await noOverflow(page));
  const ovAxe = await axe(page);
  check(`${width}px overview: 0 axe violations`, ovAxe.length === 0, ovAxe.join(', '));
  // Site switcher open: no overflow, no axe violations, closes with Escape
  await page.getByRole('combobox', { name: 'Select site' }).click();
  await page.getByRole('listbox', { name: 'Sites' }).waitFor();
  await page.waitForTimeout(450); // let the 0.32s entrance fade finish so axe measures final colours
  check(`${width}px site switcher open: no horizontal overflow`, await noOverflow(page));
  const ddAxe = await axe(page);
  check(`${width}px site switcher open: 0 axe violations`, ddAxe.length === 0, ddAxe.join(', '));
  await page.keyboard.press('Escape');
  if (width < 1024) {
    check(`${width}px: closed navigation drawer is inert`, await page.evaluate(() => !!document.querySelector('#app-sidebar[inert]')));
  }
  await page.screenshot({ path: shot(`ui-overview-${width}.png`), fullPage: true });

  await page.goto(`${APP}/entries`);
  await page.locator(width < 768 ? 'ul.divide-y li' : 'tbody tr').first().waitFor({ timeout: 20000 });
  check(`${width}px entries: no horizontal overflow`, await noOverflow(page));
  // Rows-per-page menu open (opens upward from the pagination bar)
  await page.getByRole('combobox', { name: 'Rows' }).scrollIntoViewIfNeeded();
  await page.getByRole('combobox', { name: 'Rows' }).click();
  await page.getByRole('listbox', { name: 'Rows' }).waitFor();
  await page.waitForTimeout(450);
  check(`${width}px rows menu open: no horizontal overflow`, await noOverflow(page));
  const rowsBox = await page.getByRole('listbox', { name: 'Rows' }).boundingBox();
  check(`${width}px rows menu open: fully inside the viewport`, rowsBox.x >= 0 && rowsBox.x + rowsBox.width <= width);
  const rowsAxe = await axe(page);
  check(`${width}px rows menu open: 0 axe violations`, rowsAxe.length === 0, rowsAxe.join(', '));
  if (width === 1440 || width === 390) await page.screenshot({ path: shot(`rows-menu-${width}.png`) });
  await page.keyboard.press('Escape');
  const enAxe = await axe(page);
  check(`${width}px entries: 0 axe violations`, enAxe.length === 0, enAxe.join(', '));
  await page.screenshot({ path: shot(`ui-entries-${width}.png`), fullPage: width >= 800 });
  check(`${width}px: no page errors`, errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctx.close();
}
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

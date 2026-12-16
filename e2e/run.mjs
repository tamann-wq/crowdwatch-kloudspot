// Runs the staging end-to-end suites one after another (they share the staging backend).
//   npm run test:e2e                 all suites
//   npm run test:e2e -- overview     one or more named suites
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ALL = ['auth', 'overview', 'entries', 'integration', 'ui-audit'];
const picked = process.argv.slice(2).filter((a) => ALL.includes(a));
const suites = picked.length ? picked : ALL;

const summary = [];
for (const name of suites) {
  console.log(`\n━━━ ${name} ━━━`);
  const r = spawnSync(process.execPath, [path.join(DIR, `${name}.e2e.mjs`)], { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });
  process.stdout.write(r.stdout);
  const m = r.stdout.match(/(\d+)\/(\d+) passed/);
  summary.push({ name, passed: m ? Number(m[1]) : 0, total: m ? Number(m[2]) : 0, ok: r.status === 0 });
}
console.log('\n━━━ Summary ━━━');
for (const s of summary) console.log(`${s.ok ? 'PASS' : 'FAIL'}  ${s.name.padEnd(12)} ${s.passed}/${s.total}`);
const passed = summary.reduce((a, s) => a + s.passed, 0);
const total = summary.reduce((a, s) => a + s.total, 0);
console.log(`Total: ${passed}/${total} checks passed`);
process.exit(summary.every((s) => s.ok) ? 0 : 1);

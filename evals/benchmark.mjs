// The official benchmark: the shop with bugs and the clean shop, 3 times each. Every run counts, good or bad.
//   node evals/benchmark.mjs --max-usd 30     the most all runs together may cost
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { REPO, version } from './shop.mjs';

const PER_RUN = 8;
const total = process.argv.includes('--max-usd') ? Number(process.argv[process.argv.indexOf('--max-usd') + 1]) : 0;
if (!(total > 0)) {
  console.error('Usage: node evals/benchmark.mjs --max-usd <amount>\nThis calls Claude 6 times. Choose the most it may cost in total.');
  process.exit(1);
}
const start = version();
const folder = join(REPO, 'evals', 'results', start);
const files = () => (existsSync(folder) ? readdirSync(folder) : []);
const spent = () => files().reduce((sum, f) => sum + JSON.parse(readFileSync(join(folder, f), 'utf8')).costUsd, 0);
const count = (kind) => files().filter((f) => f.startsWith(`${kind}-`)).length;

// Alternates, so a stop halfway still leaves both kinds. Saved runs are never repeated or replaced.
for (let i = 1; i <= 3; i++) {
  for (const kind of ['bugs', 'clean']) {
    if (count(kind) >= i) continue;
    if (version() !== start) throw new Error('The skills or the shop changed during the benchmark. Start again.');
    const left = total - spent();
    if (left < 1) {
      console.log(`Stopped: $${spent().toFixed(2)} of $${total} is spent.`);
      process.exit(1);
    }
    console.log(`Run ${i} of 3, ${kind}. Spent so far: $${spent().toFixed(2)}`);
    const before = count(kind);
    spawnSync(process.execPath, [join(REPO, 'evals', 'run.mjs'), ...(kind === 'clean' ? ['--clean'] : []), '--max-usd', Math.min(PER_RUN, left).toFixed(2)], { stdio: 'inherit' });
    if (count(kind) === before) throw new Error('The run stopped before Claude finished, and nothing was saved. See the error above.');
  }
}
spawnSync(process.execPath, [join(REPO, 'evals', 'compare.mjs')], { stdio: 'inherit' });

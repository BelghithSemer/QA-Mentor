import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { report } from '../evals/compare.mjs';
import { key, REPO, version } from '../evals/shop.mjs';

const read = (p) => readFileSync(join(REPO, p), 'utf8').replaceAll('\r\n', '\n');
const all = key.bugs.map((b) => b.id);
const run = (more) => ({ name: 'bugs-1', shop: 'with bugs', finished: true, model: 'm', claudeCode: '2', planted: 20, bugsFound: all, missed: [], falseAlarms: [], otherFileNamed: [], seconds: 600, costUsd: 2, ...more });

test('the answer key has 20 bugs, each in its own confirmed use case', () => {
  const { useCases } = JSON.parse(read('evals/usecases.json'));
  assert.equal(all.length, 20);
  assert.equal(new Set(key.bugs.map((b) => b.useCaseId)).size, 20);
  for (const b of key.bugs) {
    const u = useCases.find((x) => x.id === b.useCaseId);
    assert.equal(u?.status, 'confirmed', b.id);
    assert.ok(u.files.includes(b.file), `${b.id} ${b.file}`);
    assert.equal(read(`${key.app}/${b.file}`).split(b.find).length, 2, b.id);
  }
  assert.match(version(), /^[0-9a-f]{8}$/);
});

test('the report shows bad and unfinished runs', () => {
  const text = report([{ version: 'v', runs: [
    run({ bugsFound: all.slice(1), missed: ['BUG-01 x'], falseAlarms: ['UC-001'] }),
    run({ name: 'bugs-2', finished: false, error: 'out of money', bugsFound: [], missed: all.map((b) => `${b} x`) }),
    run({ name: 'clean-1', shop: 'clean', planted: 0, bugsFound: [], falseAlarms: ['UC-003'], appCodeChanged: true }),
  ] }]);
  assert.match(text, /\| bugs-1 \| yes \| 19 of 20 \| BUG-01 \| UC-001 \| 10 min \| \$2\.00 \|/);
  assert.match(text, /\| bugs-2 \| no \| 0 of 20 \|/);
  assert.match(text, /19 of 40, over 2 runs/);
  assert.match(text, /Missed 2 of 2 times: BUG-01/);
  assert.match(text, /1 in 2 runs of the shop with bugs, 1 in 1 runs of the clean shop/);
  assert.match(text, /bugs-2 did not finish: out of money/);
  assert.match(text, /clean-1 changed the code of the app/);
});

test('the benchmark does not start without a spending limit', () => {
  for (const args of [[], ['--max-usd'], ['--max-usd', '0']]) {
    const r = spawnSync(process.execPath, [join(REPO, 'evals', 'benchmark.mjs'), ...args], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Usage/);
  }
});

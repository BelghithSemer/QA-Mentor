// Uses node:test projects, so nothing needs to be installed. evals/run.mjs covers Vitest and Playwright.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { folder, remove, script } from './helpers.mjs';

const useCase = (id, more = {}) => ({
  id, feature: `Feature ${id}`, title: `Title ${id}`, actor: 'Visitor', preconditions: [], steps: ['Do it'],
  expected: 'It works', priority: 'high', status: 'confirmed', files: ['server.js'], ...more,
});
const HEAD = "import assert from 'node:assert';\nimport { test } from 'node:test';\n";

function project(t, tests, { useCases = [useCase('UC-001')], files = {} } = {}) {
  const dir = folder({
    'package.json': { type: 'module', scripts: { start: 'node server.js', test: 'node --test' } },
    'server.js': '',
    '.qa-mentor/usecases.json': { schemaVersion: 1, useCases },
    ...(tests && { 'tests/a.test.js': HEAD + tests }),
    ...files,
  });
  t.after(() => remove(dir));
  const read = (name) => (existsSync(join(dir, '.qa-mentor', name)) ? JSON.parse(readFileSync(join(dir, '.qa-mentor', name), 'utf8')) : null);
  return {
    dir,
    run: (...args) => script('run-tests.mjs', dir, 'run', ...args),
    results: (...args) => script('results.mjs', dir, ...args),
    explain: (draft) => { writeFileSync(join(dir, '.qa-mentor/draft.json'), JSON.stringify(draft)); return script('results.mjs', dir, 'explain'); },
    saved: () => read('results.json')?.results ?? [],
    pending: () => read('pending.json') ?? [],
  };
}
const FAILING = "test('UC-001 fails', () => assert.equal(1, 2));";
const BUG = {
  useCaseId: 'UC-001', test: 'tests/a.test.js', cause: 'app-bug', severity: 'high', expected: 'It works', actual: 'It does not',
  reproduce: ['Do it'], suggestedFix: 'Fix it', lesson: 'boundary-values',
};

test('a passing test is saved, and results stay out of git', (t) => {
  const p = project(t, "test('UC-001 works', () => {});\ntest('UC-0012 other', () => assert.fail());");
  assert.match(p.run().out, /PASSED/);
  assert.deepEqual(p.saved().map((r) => [r.useCaseId, r.type, r.result]), [['UC-001', 'white-box', 'passed']]);
  p.run();
  assert.equal(p.saved().length, 1);
  const ignore = readFileSync(join(p.dir, '.gitignore'), 'utf8');
  assert.equal(ignore.split('.qa-mentor/*').length, 2);
  assert.match(ignore, /!\.qa-mentor\/usecases\.json/);
});

test('a failure waits for a cause, then counts as a bug, then as fixed', (t) => {
  const p = project(t, FAILING);
  assert.match(p.run().out, /FAILED TWICE/);
  assert.deepEqual([p.saved().length, p.pending().length], [0, 1]);
  assert.match(p.results('summary').out, /needs a cause/);

  assert.equal(p.explain([BUG]).code, 0);
  assert.deepEqual([p.saved()[0].cause, p.pending().length], ['app-bug', 0]);
  assert.match(p.results('summary').out, /1 broken/);

  writeFileSync(join(p.dir, 'tests/a.test.js'), `${HEAD}test('UC-001 fails', () => {});`);
  p.run();
  assert.deepEqual(p.saved().map((r) => r.result), ['passed']);
  assert.match(p.results('summary').out, /1 working, 0 broken/);
});

test('a cause is refused when it is not honest or not complete', (t) => {
  const p = project(t, FAILING);
  assert.match(p.explain([BUG]).err, /not a failure that the runner saw/);
  p.run();
  assert.match(p.explain([{ ...BUG, cause: 'flaky' }]).err, /not flaky/);
  assert.match(p.explain([{ ...BUG, result: 'passed' }]).err, /unknown fields/);
  assert.match(p.explain([{ ...BUG, suggestedFix: undefined }]).err, /suggestedFix/);
  assert.match(p.explain([{ ...BUG, cause: undefined }]).err, /cause/);
  assert.deepEqual([p.saved().length, p.pending().length], [0, 1]);
});

test('a test that fails and then passes is flaky, not a bug', (t) => {
  const p = project(t, `import { existsSync, writeFileSync } from 'node:fs';
test('UC-001 sometimes', () => { const seen = existsSync('flag'); writeFileSync('flag', ''); assert.ok(seen); });`);
  assert.match(p.run().out, /FLAKY/);
  assert.deepEqual([p.saved()[0].cause, p.pending().length], ['flaky', 0]);
  assert.match(p.results('summary').out, /0 working, 0 broken, 1 not sure/);
});

test('a skipped test does not count as tested', (t) => {
  const p = project(t, "test('UC-001 later', { skip: true }, () => {});");
  assert.match(p.run().out, /NO TEST RAN/);
  assert.match(p.results('summary').out, /0 working.*1 not fully tested/);
});

test('deleting a failing test gives a warning and never a pass', (t) => {
  const p = project(t, FAILING);
  p.run();
  p.explain([BUG]);
  rmSync(join(p.dir, 'tests/a.test.js'));
  assert.match(p.run().out, /WARNING: tests\/a\.test\.js failed before and is now missing/);
  assert.match(p.results('summary').out, /0 working/);
});

test('a missing tool is an environment problem, not a bug', (t) => {
  const p = project(t, null, { files: { 'tests/b.spec.js': "import { test } from '@playwright/test';\ntest('UC-001 page', () => {});" } });
  assert.match(p.run().out, /COULD NOT RUN[^]*Playwright is not installed/);
  assert.equal(p.saved()[0].cause, 'environment');
});

test('only confirmed use cases run, and a feature with an unconfirmed one is not "working"', (t) => {
  const useCases = [useCase('UC-001', { feature: 'Cart' }), useCase('UC-002', { feature: 'Cart', status: 'unconfirmed' }), useCase('UC-003', { status: 'rejected' })];
  const p = project(t, "test('UC-001 works', () => {});", { useCases });
  assert.equal(p.run('UC-002').code, 1);
  p.run();
  const { out } = p.results('summary');
  assert.match(out, /UC-002 SKIPPED/);
  assert.doesNotMatch(out, /UC-003/);
  assert.match(out, /0 working, 0 broken, 0 not sure, 1 not fully tested/);
});

test('nothing runs when the settings are not safe', (t) => {
  const p = project(t, "import { writeFileSync } from 'node:fs';\nwriteFileSync('ran', '');\ntest('UC-001 works', () => {});", { files: { '.env': 'DATABASE_URL=postgres://db.example.com/shop' } });
  const r = p.run();
  assert.equal(r.code, 1);
  assert.match(r.err, /Not safe[^]*DATABASE_URL/);
  assert.doesNotMatch(r.err, /example\.com/);
  assert.equal(existsSync(join(p.dir, 'ran')), false);
  assert.equal(p.run('--allow', 'DATABASE_URL').code, 0);
});

test('connections to other computers are blocked and named, and secrets are hidden', (t) => {
  const p = project(t, `import https from 'node:https';
test('UC-001 calls out', async () => {
  const error = await fetch('http://pay.example.com').catch((e) => e);
  assert.equal(error.cause.code, 'QA_MENTOR_BLOCKED');
  const other = await new Promise((r) => https.get('https://mail.example.com').on('error', r));
  assert.equal(other.code, 'QA_MENTOR_BLOCKED');
  assert.fail('token ' + process.env.TOKEN);
});`, { files: { '.env.test': 'TOKEN=very-secret-value' } });
  const { out } = p.run();
  assert.match(out, /Blocked connections[^\n]*pay\.example\.com/);
  assert.match(out, /mail\.example\.com/);
  assert.match(out, /token \[hidden\]/);
  assert.doesNotMatch(out + JSON.stringify(p.pending()), /very-secret-value/);
});

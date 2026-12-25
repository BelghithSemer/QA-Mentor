// Makes real commits in temporary repositories.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { folder, remove, script } from './helpers.mjs';

const useCase = (id, files) => ({
  id, feature: 'Prices', title: `Title ${id}`, actor: 'Visitor', preconditions: [], steps: ['Do it'], expected: 'It works', priority: 'high', status: 'confirmed', files,
});
const APP = {
  'package.json': { type: 'module', scripts: { start: 'node server.js', test: 'node --test' } },
  'server.js': '',
  'lib/price.js': 'export const price = () => 5;\n',
  'lib/name.js': "export const name = () => 'a';\n",
  'tests/price.test.js': "import assert from 'node:assert';\nimport { test } from 'node:test';\nimport { price } from '../lib/price.js';\ntest('UC-001 price', () => assert.equal(price(), 5));\n",
  'tests/name.test.js': "import assert from 'node:assert';\nimport { test } from 'node:test';\nimport { name } from '../lib/name.js';\ntest('UC-002 name', () => assert.equal(name(), 'a'));\n",
  '.qa-mentor/usecases.json': { schemaVersion: 1, useCases: [useCase('UC-001', ['lib/price.js']), useCase('UC-002', ['lib/name.js'])] },
};
const WRONG = 'export const price = () => 6;\n';

function repo(t, { sub = '', files = {}, app = {} } = {}) {
  const top = folder({ ...Object.fromEntries(Object.entries({ ...APP, ...app }).map(([k, v]) => [sub + k, v])), ...files });
  t.after(() => remove(top));
  const dir = join(top, sub);
  const git = (...args) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.autocrlf=false', ...args], { cwd: args[0] === 'add' ? top : dir, encoding: 'utf8' });
  spawnSync('git', ['init', '-q', '-b', 'main'], { cwd: top });
  git('add', '-A');
  git('commit', '-q', '-m', 'Start', '--no-verify');
  const write = (name, text) => { mkdirSync(dirname(join(dir, name)), { recursive: true }); writeFileSync(join(dir, name), text); };
  const read = (name) => (existsSync(join(top, name)) ? readFileSync(join(top, name), 'utf8') : null);
  const commit = (...args) => { git('add', '-A'); const r = git('commit', '-q', '-m', 'Change', ...args); return { code: r.status, out: r.stdout + r.stderr }; };
  return { top, dir, git, write, read, commit, turn: (...args) => script('automate.mjs', dir, ...args) };
}
const HOOK = '.git/hooks/pre-commit';

test('nothing changes until something is turned on', (t) => {
  const r = repo(t);
  const { out } = r.turn('status');
  assert.match(out, /Git hook: off\n {2}Would create \.git\/hooks\/pre-commit/);
  assert.match(out, /GitHub Actions: off/);
  assert.equal(r.read(HOOK), null);
  assert.equal(r.git('status', '--porcelain').stdout, '');
});

test('the hook stops a commit that breaks a test and lets good commits through', (t) => {
  const r = repo(t);
  assert.equal(r.turn('hook', 'on').code, 0);
  r.write('lib/name.js', "export const name = () => 'a'; // same\n");
  const good = r.commit();
  assert.equal(good.code, 0, good.out);
  assert.match(good.out, /UC-002 passed/);
  assert.doesNotMatch(good.out, /UC-001/);

  r.write('lib/price.js', WRONG);
  const bad = r.commit();
  assert.equal(bad.code, 1);
  assert.match(bad.out, /commit stopped[^]*6 !== 5|commit stopped[^]*UC-001 price/);
  assert.equal(r.git('log', '--oneline').stdout.trim().split('\n').length, 2);
  assert.equal(r.commit('--no-verify').code, 0);
  // Only results of a run asked for by the user are saved.
  assert.equal(r.read('.qa-mentor/results.json'), null);
});

test('a problem that is already known does not stop later commits', (t) => {
  const r = repo(t);
  r.write('lib/price.js', WRONG);
  r.commit();
  r.turn('hook', 'on');
  assert.match(script('run-tests.mjs', r.dir, 'run', 'UC-001').out, /FAILED TWICE/);
  r.write('lib/price.js', `${WRONG}// more\n`);
  const { code, out } = r.commit();
  assert.equal(code, 0, out);
  assert.match(out, /known problem, still there: UC-001 price/);
});

test('something that broke since the last commit stops the commit, also when the check found it already', (t) => {
  const r = repo(t);
  const run = () => script('run-tests.mjs', r.dir, 'run', 'UC-001').out;
  r.turn('hook', 'on');
  assert.match(run(), /PASSED/);
  r.write('lib/price.js', WRONG);
  assert.match(run(), /passed before/);
  assert.match(run(), /passed before/);
  assert.equal(r.commit().code, 1);
  r.write('.qa-mentor/draft.json', JSON.stringify([{ useCaseId: 'UC-001', test: 'tests/price.test.js', cause: 'app-bug', severity: 'high', expected: '5', actual: '6', reproduce: ['Look'], suggestedFix: 'lib/price.js:1 - 5', lesson: 'regression' }]));
  assert.equal(script('results.mjs', r.dir, 'explain').code, 0);
  assert.equal(r.commit().code, 1);
  // Once the user has chosen to commit it, it is a known problem.
  r.git('commit', '-q', '-m', 'Anyway', '--no-verify');
  r.write('lib/price.js', `${WRONG}// more\n`);
  const later = r.commit();
  assert.equal(later.code, 0, later.out);
  assert.match(later.out, /known problem/);
});

test('the hook never stops a commit because of its own problems', (t) => {
  const r = repo(t);
  r.turn('hook', 'on');
  r.write('.env', 'DATABASE_URL=postgres://db.example.com/shop');
  r.write('lib/price.js', WRONG);
  const unsafe = r.commit();
  assert.equal(unsafe.code, 0, unsafe.out);
  assert.match(unsafe.out, /not checked\. DATABASE_URL/);
  r.write('.env', '');
  r.write('.qa-mentor/usecases.json', '{');
  const invalid = r.commit();
  assert.equal(invalid.code, 0, invalid.out);
  assert.match(invalid.out, /not checked\. Cannot read/);
  remove(join(r.dir, '.qa-mentor/runner'));
  r.write('lib/name.js', '');
  const gone = r.commit();
  assert.equal(gone.code, 0, gone.out);
  assert.match(gone.out, /not checked, because Node\.js or/);
});

test('slow tests are stopped after 30 seconds and the commit goes on', { timeout: 60_000 }, (t) => {
  const r = repo(t, { app: { 'tests/price.test.js': "import { test } from 'node:test';\nimport '../lib/price.js';\ntest('UC-001 slow', () => new Promise((r) => setTimeout(r, 50_000)));\n" } });
  r.turn('hook', 'on');
  r.write('lib/price.js', WRONG);
  const started = Date.now();
  const { code, out } = r.commit();
  assert.equal(code, 0, out);
  assert.match(out, /longer than 30 seconds/);
  assert.ok(Date.now() - started < 34_000);
});

test('an existing hook still runs, and turning ours off leaves it exactly as it was', (t) => {
  const mine = '#!/bin/bash\necho mine ran\nexec true\n';
  const r = repo(t);
  writeFileSync(join(r.top, HOOK), mine);
  chmodSync(join(r.top, HOOK), 0o755);
  assert.match(r.turn('status').out, /add a few lines to your existing/);
  r.turn('hook', 'on');
  r.turn('hook', 'on');
  assert.equal(r.read(HOOK).split('>>> qa-mentor >>>').length, 2);
  r.write('lib/name.js', "export const name = () => 'a'; // same\n");
  assert.match(r.commit().out, /UC-002 passed[^]*mine ran/);
  r.write('lib/price.js', WRONG);
  assert.equal(r.commit().code, 1);
  r.turn('hook', 'off');
  assert.equal(r.read(HOOK), mine);
  assert.equal(r.read('.qa-mentor/runner/run-tests.mjs'), null);
  assert.match(r.turn('hook', 'off').out, /already off/);
});

test('a hook made by us disappears completely', (t) => {
  const r = repo(t);
  r.turn('hook', 'on');
  r.turn('hook', 'off');
  assert.equal(r.read(HOOK), null);
});

test('Husky: the hook goes into the shared file and the runner is shared too', (t) => {
  const mine = 'echo husky ran\n';
  const r = repo(t, { files: { '.husky/pre-commit': mine, '.husky/_/pre-commit': '#!/bin/sh\nsh -e .husky/pre-commit\n' } });
  chmodSync(join(r.top, '.husky/_/pre-commit'), 0o755);
  r.git('config', 'core.hooksPath', '.husky/_');
  assert.match(r.turn('hook', 'on').out, /\.husky\/pre-commit[^]*Commit it together with/);
  r.write('lib/name.js', "export const name = () => 'a'; // same\n");
  assert.match(r.commit().out, /UC-002 passed[^]*husky ran/);
  assert.match(r.git('ls-files').stdout, /\.qa-mentor\/runner\/lib\/guard\.mjs/);
  r.turn('hook', 'off');
  assert.equal(r.read('.husky/pre-commit'), mine);
  assert.doesNotMatch(r.read('.gitignore'), /runner/);
});

for (const [name, text, reason] of [
  ['written by another tool', '#!/bin/sh\n# File generated by pre-commit: https://pre-commit.com\n', /another tool/],
  ['that is not a shell script', '#!/usr/bin/env python3\nprint(1)\n', /not a shell script/],
]) test(`a hook ${name} is not touched`, (t) => {
  const r = repo(t);
  writeFileSync(join(r.top, HOOK), text);
  chmodSync(join(r.top, HOOK), 0o755);
  const { code, err } = r.turn('hook', 'on');
  assert.equal(code, 1);
  assert.match(err, reason);
  assert.equal(r.read(HOOK), text);
  assert.equal(r.read('.qa-mentor/runner/run-tests.mjs'), null);
});

test('hooks shared with other projects are not touched', (t) => {
  const r = repo(t);
  const shared = folder();
  t.after(() => remove(shared));
  r.git('config', 'core.hooksPath', shared);
  assert.match(r.turn('hook', 'on').err, /other projects use too/);
  assert.equal(existsSync(join(shared, 'pre-commit')), false);
});

test('works in a folder of a bigger repository, also with "commit -a"', (t) => {
  const r = repo(t, { sub: 'my app/' });
  r.turn('hook', 'on');
  r.write('lib/price.js', WRONG);
  const all = r.git('commit', '-q', '-a', '-m', 'Change');
  assert.equal(all.status, 1, all.stderr);
  assert.match(all.stdout + all.stderr, /commit stopped[^]*UC-001 price/);
  // Only the chosen file is committed, so only its use case is tested.
  r.write('lib/name.js', "export const name = () => 'a'; // same\n");
  const one = r.git('commit', '-q', '-m', 'Change', '--', 'lib/name.js');
  assert.equal(one.status, 0, one.stderr);
  assert.match(one.stdout + one.stderr, /UC-002 passed/);
});

test('GitHub Actions: writes the file, never replaces another one, and goes away cleanly', (t) => {
  const r = repo(t, { sub: 'web/', files: { 'web/.nvmrc': '22', 'pnpm-lock.yaml': '' } });
  const before = r.git('status', '--porcelain').stdout;
  assert.match(r.turn('actions', 'on').out, /starts working after you commit and push/);
  const text = r.read('.github/workflows/qa-mentor.yml');
  assert.match(text, /^on: push$/m);
  assert.match(text, /node-version-file: "web\/\.nvmrc"/);
  assert.match(text, /pnpm install --frozen-lockfile\n {8}working-directory: "\."/);
  assert.match(text, /run-tests\.mjs ci\n {8}working-directory: "web"/);
  r.git('add', '-A');
  assert.match(r.git('ls-files').stdout, /\.qa-mentor\/runner\/run-tests\.mjs/);
  r.turn('actions', 'off');
  r.git('add', '-A');
  assert.equal(existsSync(join(r.top, '.github')), false);
  assert.equal(r.git('status', '--porcelain').stdout.replace(/^A {2}web\/\.gitignore\n/m, ''), before);

  mkdirSync(join(r.top, '.github/workflows'), { recursive: true });
  writeFileSync(join(r.top, '.github/workflows/qa-mentor.yml'), 'name: mine\n');
  assert.equal(r.turn('actions', 'on').code, 1);
  assert.equal(r.read('.github/workflows/qa-mentor.yml'), 'name: mine\n');
});

test('turning one off keeps the runner for the other', (t) => {
  const r = repo(t);
  r.turn('actions', 'on');
  r.turn('hook', 'on');
  r.turn('actions', 'off');
  assert.ok(r.read('.qa-mentor/runner/run-tests.mjs'));
});

test('the full run on GitHub fails for a bug and for an app without any test', (t) => {
  const r = repo(t);
  assert.equal(script('run-tests.mjs', r.dir, 'ci').code, 0);
  r.write('lib/price.js', WRONG);
  const bad = script('run-tests.mjs', r.dir, 'ci');
  assert.equal(bad.code, 1);
  assert.match(bad.out, /Passed: UC-002\nFAILED: UC-001/);
  remove(join(r.dir, 'tests'));
  remove(join(r.dir, '.qa-mentor/results.json'));
  remove(join(r.dir, '.qa-mentor/pending.json'));
  const none = script('run-tests.mjs', r.dir, 'ci');
  assert.equal(none.code, 1);
  assert.match(none.err, /Nothing was tested/);
});

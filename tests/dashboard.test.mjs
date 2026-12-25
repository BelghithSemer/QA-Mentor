import assert from 'node:assert/strict';
import { existsSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { folder, remove, script } from './helpers.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const EVIL = `<script>alert(1)</script>"'><img src=x onerror=alert(1)>`;
const ranAt = '2030-01-02T10:00:00.000Z';

const useCase = (id, feature, more = {}) => ({
  id, feature, title: `Title ${id}`, preconditions: [], steps: ['Do it'], expected: 'It works', priority: 'high',
  actor: 'visitor', files: ['lib/a.ts'], status: 'confirmed', ...more,
});
const passed = (useCaseId, more = {}) => ({ useCaseId, test: `tests/${useCaseId}.test.ts`, type: 'white-box', result: 'passed', commit: 'abc1234', ranAt, ...more });
const bug = (useCaseId, more = {}) => ({
  ...passed(useCaseId), result: 'failed', cause: 'app-bug', severity: 'high', expected: 'Expected text', actual: 'Actual text',
  reproduce: ['First step', 'Second step'], suggestedFix: 'lib/a.ts:1 - change it', lesson: 'boundary-values', ...more,
});

function build(t, { useCases, results = [], pending, files = {}, screenshots = {} }) {
  const dir = folder({
    'package.json': { name: 'my-shop' }, 'lib/a.ts': 'x',
    '.qa-mentor/usecases.json': { schemaVersion: 1, useCases },
    '.qa-mentor/results.json': { schemaVersion: 1, results },
    ...(pending && { '.qa-mentor/pending.json': pending }),
    '.qa-mentor/screenshots/keep.txt': '', ...files,
  });
  t.after(() => remove(dir));
  for (const [name, bytes] of Object.entries(screenshots)) writeFileSync(join(dir, '.qa-mentor', name), bytes);
  const r = script('dashboard.mjs', dir, 'build');
  const path = join(dir, '.qa-mentor', 'dashboard.html');
  return { ...r, dir, html: existsSync(path) ? readFileSync(path, 'utf8') : '' };
}
const tiles = (html) => [...html.matchAll(/<strong>(\d+)<\/strong>/g)].map((m) => Number(m[1]));
const order = (html) => [...html.matchAll(/<article class="card" id="(UC-\d+)"/g)].map((m) => m[1]);

test('text from the project can never become part of the page', (t) => {
  const { html, code, err } = build(t, {
    useCases: [useCase('UC-001', EVIL, { title: EVIL, files: [EVIL] }), useCase('UC-002', EVIL), useCase('UC-003', EVIL, { title: EVIL, status: 'unconfirmed' })],
    results: [bug('UC-001', { expected: EVIL, actual: EVIL, reproduce: [EVIL], suggestedFix: EVIL, evidence: [EVIL], commit: EVIL })],
    pending: [{ useCaseId: 'UC-002', test: EVIL, type: 'black-box', commit: null, ranAt, errors: [EVIL] }],
    files: { 'package.json': { name: EVIL } },
  });
  assert.equal(code, 0, err);
  assert.match(html, /&lt;script&gt;alert\(1\)/);
  assert.doesNotMatch(html, /<script|<img|<[^>]*\sonerror/i);
});

test('the page needs no internet and runs no scripts', (t) => {
  const { html } = build(t, { useCases: [useCase('UC-001', 'Cart')], results: [passed('UC-001')] });
  assert.match(html, /default-src 'none'/);
  assert.doesNotMatch(html, /https?:|@import|<link|<script/i);
});

test('counts features that work, features that are broken and use cases without a test', (t) => {
  const { html } = build(t, {
    useCases: [useCase('UC-001', 'Cart'), useCase('UC-002', 'Orders'), useCase('UC-003', 'Orders'), useCase('UC-004', 'Search'),
      useCase('UC-005', 'Login', { status: 'unconfirmed' }), useCase('UC-006', 'Old', { status: 'rejected' })],
    results: [passed('UC-001'), passed('UC-002'), bug('UC-003')],
  });
  assert.deepEqual(tiles(html), [1, 1, 2]);
  assert.match(html, /You have not confirmed what should happen/);
  assert.match(html, /There is no test for it yet/);
  assert.doesNotMatch(html, /UC-006/);
});

test('a feature with an untested use case is not shown as working', (t) => {
  const { html } = build(t, { useCases: [useCase('UC-001', 'Cart'), useCase('UC-002', 'Cart')], results: [passed('UC-001')] });
  assert.deepEqual(tiles(html), [0, 0, 1]);
  assert.match(html, /Partly tested/);
});

test('the most serious problem comes first, then the most important use case', (t) => {
  const { html, out } = build(t, {
    useCases: [useCase('UC-001', 'A'), useCase('UC-002', 'A', { priority: 'low' }), useCase('UC-003', 'A'), useCase('UC-004', 'A')],
    results: [bug('UC-001', { severity: 'low' }), bug('UC-002'), bug('UC-003'), bug('UC-004', { severity: 'medium' })],
  });
  assert.deepEqual(order(html), ['UC-003', 'UC-002', 'UC-004', 'UC-001']);
  assert.match(out, /1 broken[^]*UC-003 \(high\)[^]*UC-001 \(low\)/);
});

test('one bug found by two tests is one problem, two bugs in one use case are two', (t) => {
  const { html } = build(t, {
    useCases: [useCase('UC-001', 'A')],
    results: [bug('UC-001'), bug('UC-001', { type: 'black-box', test: 'tests/a.spec.ts', suggestedFix: 'lib/a.ts:1 - same fix in other words', actual: 'What the user sees' }),
      bug('UC-001', { test: 'tests/b.test.ts', suggestedFix: 'lib/a.ts:9 - another fix' })],
  });
  assert.equal(html.match(/<article/g).length, 2);
  assert.equal(html.match(/id="UC-001"/g).length, 1);
  assert.match(html, /What the user sees/);
  assert.match(html, /2 problems to fix/);
  assert.match(html, /used like a user and when checked in the code/);
});

test('only app bugs are shown as problems', (t) => {
  const { html } = build(t, {
    useCases: ['UC-001', 'UC-002', 'UC-003', 'UC-004'].map((id) => useCase(id, id)),
    results: ['flaky', 'environment', 'test-bug'].map((cause, i) => ({ ...passed(`UC-00${i + 1}`), result: 'failed', cause, actual: `Reason ${cause}` })),
    pending: [{ useCaseId: 'UC-004', test: 'tests/d.spec.ts', type: 'black-box', commit: null, ranAt, errors: ['Timeout'] }],
  });
  assert.doesNotMatch(html, /<article/);
  assert.deepEqual(tiles(html), [0, 0, 0]);
  for (const text of ['Reason flaky', 'Reason environment', 'Reason test-bug', 'Timeout', 'nobody has looked for the cause yet']) assert.ok(html.includes(text), text);
});

test('puts our screenshots into the page and never reads other files', (t) => {
  const { html } = build(t, {
    useCases: [useCase('UC-001', 'A')],
    results: [bug('UC-001', { evidence: ['screenshots/uc-001.png', 'screenshots/missing.png', 'screenshots/fake.png', '../secret.png', 'screenshots/../../secret.png'] })],
    screenshots: { 'screenshots/uc-001.png': PNG, 'screenshots/fake.png': 'text', '../secret.png': PNG },
  });
  assert.equal(html.match(/<img/g).length, 1);
  assert.ok(html.includes(PNG.toString('base64')));
});

test('hides secrets that got into the results', (t) => {
  const { html } = build(t, {
    useCases: [useCase('UC-001', 'A')], results: [bug('UC-001', { actual: 'Failed with key very-secret-value' })],
    files: { '.env': 'KEY=very-secret-value' },
  });
  assert.doesNotMatch(html, /very-secret-value/);
  assert.match(html, /Failed with key \[hidden\]/);
});

test('warns when the code changed after the test', (t) => {
  const options = { useCases: [useCase('UC-001', 'A')], results: [passed('UC-001')] };
  const { html, dir } = build(t, options);
  assert.doesNotMatch(html, /may be out of date/);
  const later = new Date('2031-01-01');
  utimesSync(join(dir, 'lib', 'a.ts'), later, later);
  script('dashboard.mjs', dir, 'build');
  assert.match(readFileSync(join(dir, '.qa-mentor', 'dashboard.html'), 'utf8'), /may be out of date/);
});

test('explains what to do before there are tests or use cases', (t) => {
  const { html } = build(t, { useCases: [useCase('UC-001', 'A')] });
  assert.match(html, /There are no results yet/);
  assert.match(html, /Nothing has been tested yet/);
  const dir = folder({ 'package.json': {} });
  t.after(() => remove(dir));
  const r = script('dashboard.mjs', dir, 'build');
  assert.equal(r.code, 1);
  assert.match(r.err, /no use cases yet/);
});

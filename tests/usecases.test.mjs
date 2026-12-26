import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { generate, target } from '../scripts-dev/build-validators.mjs';
import { folder, remove, script } from './helpers.mjs';

const proposal = (title, more = {}) => ({
  feature: 'Booking', title, actor: 'Visitor', preconditions: [], steps: ['Press Book'],
  expected: 'A booking is created', priority: 'high', files: ['app.js'], ...more,
});

function project(t) {
  const dir = folder({ 'app.js': '', '.qa-mentor/.keep': '' });
  t.after(() => remove(dir));
  const run = (...args) => script('usecases.mjs', dir, ...args);
  const draft = (data) => writeFileSync(join(dir, '.qa-mentor/draft.json'), JSON.stringify(data));
  const raw = () => readFileSync(join(dir, '.qa-mentor/usecases.json'), 'utf8');
  return {
    dir, run, draft, raw,
    add: (...list) => { draft(list); return run('add'); },
    answer: (data) => { draft(data); return run('answer'); },
    get: () => JSON.parse(raw()).useCases,
  };
}

test('the committed validator matches the schema', async () => {
  assert.equal(readFileSync(target, 'utf8'), await generate());
});

test('new use cases get an ID and are always unconfirmed', (t) => {
  const p = project(t);
  assert.equal(p.add(proposal('A', { status: 'confirmed', id: 'UC-900' }), proposal('B')).code, 0);
  assert.deepEqual(p.get().map((u) => [u.id, u.status]), [['UC-001', 'unconfirmed'], ['UC-002', 'unconfirmed']]);
  assert.equal(existsSync(join(p.dir, '.qa-mentor/draft.json')), false);
  assert.equal(p.run('validate').code, 0);
});

test('mapping again keeps IDs, decisions and rejected use cases', (t) => {
  const p = project(t);
  p.add(proposal('A'), proposal('B'));
  p.answer({ confirm: ['UC-001'], reject: ['UC-002'] });
  p.add(proposal('a', { expected: 'Changed' }), proposal('B'), proposal('C'));
  assert.deepEqual(p.get().map((u) => [u.id, u.status, u.expected]), [
    ['UC-001', 'confirmed', 'A booking is created'],
    ['UC-002', 'rejected', 'A booking is created'],
    ['UC-003', 'unconfirmed', 'A booking is created'],
  ]);
});

test('an open question blocks every answer until it is settled', (t) => {
  const p = project(t);
  p.add(proposal('A'), proposal('B', { question: 'Should places come back?' }));
  const r = p.answer({ confirm: ['UC-001', 'UC-002'] });
  assert.equal(r.code, 1);
  assert.match(r.err, /Should places come back/);
  assert.equal(p.answer({ correct: { 'UC-002': { expected: 'Places come back' } } }).code, 1);
  assert.deepEqual(p.get().map((u) => [u.status, u.expected]), Array(2).fill(['unconfirmed', 'A booking is created']));

  assert.equal(p.answer({ confirm: ['UC-001'], correct: { 'UC-002': { expected: 'Places come back', question: null } } }).code, 0);
  const second = p.get()[1];
  assert.deepEqual([second.status, second.expected, 'question' in second], ['confirmed', 'Places come back', false]);
  assert.equal(existsSync(join(p.dir, '.qa-mentor/draft.json')), false);
});

test('a correction cannot change the ID and leaves other use cases alone', (t) => {
  const p = project(t);
  p.add(proposal('A'), proposal('B'));
  assert.equal(p.answer({ correct: { 'UC-001': { expected: 'Other', status: 'rejected', id: 'UC-009' } } }).code, 0);
  assert.deepEqual(p.get().map((u) => [u.id, u.status, u.expected]), [
    ['UC-001', 'confirmed', 'Other'],
    ['UC-002', 'unconfirmed', 'A booking is created'],
  ]);
});

test('bad input is refused and the saved file stays the same', (t) => {
  const p = project(t);
  p.add(proposal('A'));
  const before = p.raw();
  const bad = {
    'empty expected': { expected: ' ' },
    'no steps': { steps: [] },
    'wrong priority': { priority: 'urgent' },
    'unknown field': { extra: 1 },
    'missing file': { files: ['nope.js'] },
    'file outside the project': { files: ['../x.js'] },
    'files not a list': { files: 'app.js' },
  };
  for (const [name, change] of Object.entries(bad)) {
    const r = p.add(proposal('B', change));
    assert.equal(r.code, 1, name);
    assert.doesNotMatch(r.err, /at file:|node:internal/, name);
    assert.equal(p.raw(), before, name);
  }
  p.draft([null]);
  assert.doesNotMatch(p.run('add').err, /at file:|node:internal/);
  const badAnswers = [
    { confirm: ['UC-404'] }, { confirm: ['UC-001'], reject: ['UC-001'] }, { confirm: 'UC-001' }, { confirmed: ['UC-001'] },
    { confirm: ['UC-001'], correct: { 'UC-001': { priority: 'urgent' } } }, { correct: { 'UC-001': null } }, null, [],
  ];
  for (const bad of badAnswers) {
    const r = p.answer(bad);
    assert.equal(r.code, 1, JSON.stringify(bad));
    assert.doesNotMatch(r.err, /at file:|node:internal/, JSON.stringify(bad));
    assert.equal(p.raw(), before, JSON.stringify(bad));
  }
  assert.equal(p.run('toString').code, 1);
  assert.equal(p.raw(), before);
});

test('validate finds a missing file, a repeated ID and damaged JSON', (t) => {
  const p = project(t);
  const file = join(p.dir, '.qa-mentor/usecases.json');
  assert.equal(p.run('validate').code, 1);
  p.add(proposal('A'));
  const [one] = p.get();
  writeFileSync(file, JSON.stringify({ schemaVersion: 1, useCases: [one, one] }));
  assert.match(p.run('validate').err, /used twice/);
  writeFileSync(file, '{');
  assert.match(p.run('list').err, /Cannot read/);
});

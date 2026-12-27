import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { test } from 'node:test';
import { folder, PLUGIN, remove, script } from './helpers.mjs';

const EVIL = '</script><script>alert(1)</script>';
const useCase = (id, more = {}) => ({
  id, feature: 'Booking', title: `Title ${id}`, actor: 'Visitor', preconditions: [], steps: ['Press Book'],
  expected: 'A booking is created', priority: 'high', status: 'unconfirmed', files: ['app.js'], ...more,
});

async function review(t, ...useCases) {
  const dir = folder({ 'app.js': '', '.qa-mentor/usecases.json': { schemaVersion: 1, useCases } });
  const child = spawn(process.execPath, [join(PLUGIN, 'scripts/review.mjs'), 'serve'], { cwd: dir });
  const ended = new Promise((done) => child.on('close', done));
  t.after(async () => { child.kill(); await ended; remove(dir); });
  let out = '';
  const url = await new Promise((done) => child.stdout.on('data', (d) => {
    out += d;
    const found = /http:\S+/.exec(out);
    if (found) done(found[0]);
  }));
  return {
    url, ended, out: () => out,
    post: (path, data) => fetch(url + path, { method: 'POST', body: typeof data === 'string' ? data : JSON.stringify(data) }),
    get: () => JSON.parse(readFileSync(join(dir, '.qa-mentor/usecases.json'), 'utf8')).useCases,
  };
}

test('answers are saved at once, undo brings the proposal back, and Finish reports them', async (t) => {
  const r = await review(t, useCase('UC-001'), useCase('UC-002', { question: 'What is the limit?' }), useCase('UC-003'));
  assert.equal((await r.post('answer', { confirm: ['UC-001'] })).status, 200);
  assert.equal((await r.post('answer', { reject: ['UC-003'] })).status, 200);
  assert.equal((await r.post('answer', { correct: { 'UC-002': { expected: 'The limit is 5', question: null } } })).status, 200);
  assert.deepEqual(r.get().map((u) => u.status), ['confirmed', 'confirmed', 'rejected']);

  await r.post('answer', { undo: 'UC-002' });
  assert.deepEqual(r.get()[1], useCase('UC-002', { question: 'What is the limit?' }));
  await r.post('answer', { correct: { 'UC-002': { expected: 'The limit is 6', question: null } } });

  assert.equal((await r.post('finish', {})).status, 200);
  assert.equal(await r.ended, 0);
  assert.match(r.out(), /2 confirmed, 0 unconfirmed, 1 rejected/);
  assert.match(r.out(), /UC-002 \(expected\)[^\n]*\n {4}Expected: The limit is 6/);
  assert.doesNotMatch(r.out(), /UC-001/);
});

test('an open question cannot be confirmed by accident, and a bad answer saves nothing', async (t) => {
  const r = await review(t, useCase('UC-001'), useCase('UC-002', { question: 'What is the limit?' }));
  const before = r.get();
  for (const bad of [{ confirm: ['UC-001', 'UC-002'] }, { confirm: ['UC-404'] }, { undo: 'UC-404' }, { correct: { 'UC-001': { expected: ' ' } } }, { other: 1 }, null, '{', 'x'.repeat(1_100_000)]) {
    const response = await r.post('answer', bad);
    assert.equal(response.status, 400);
    assert.doesNotMatch(await response.text(), /at file:|node:internal/);
    assert.deepEqual(r.get(), before);
  }
});

test('other websites cannot read the page or send answers', async (t) => {
  const r = await review(t, useCase('UC-001'));
  const { origin, port, pathname } = new URL(r.url);
  assert.equal((await fetch(origin)).status, 404);
  assert.equal((await fetch(`${origin}/${'0'.repeat(32)}/answer`, { method: 'POST', body: '{"confirm":["UC-001"]}' })).status, 404);
  const otherName = await new Promise((done) => request({ host: '127.0.0.1', port, path: pathname, headers: { host: 'evil.example' } }, (x) => { x.resume(); done(x.statusCode); }).end());
  assert.equal(otherName, 404);
  assert.equal(r.get()[0].status, 'unconfirmed');
});

test('text from the project cannot become code in the page', async (t) => {
  const r = await review(t, useCase('UC-001', { title: EVIL, expected: EVIL }));
  const response = await fetch(r.url);
  assert.match(response.headers.get('content-security-policy'), /default-src 'none'/);
  const html = await response.text();
  assert.ok(!html.includes(EVIL));
  assert.equal(html.match(/<\/script>/g).length, 2);
});

test('it says so when there is nothing to review', (t) => {
  const dir = folder({ 'app.js': '' });
  t.after(() => remove(dir));
  assert.match(script('review.mjs', dir, 'serve').err, /no use cases/);
});

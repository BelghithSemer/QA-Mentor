import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { LESSONS, loadLesson, renderLesson } from '../plugins/qa-mentor/scripts/lib/lesson.mjs';
import { folder, PLUGIN, remove, script } from './helpers.mjs';

const EVIL = `</script><script>alert(1)</script>"'><img src=x onerror=alert(1)>`;
const useCase = (id, title = `Title ${id}`) => ({
  id, feature: 'Cart', title, actor: 'Visitor', preconditions: [], steps: ['Do it'], expected: 'It works', priority: 'high', status: 'confirmed', files: ['a.js'],
});
const bug = (useCaseId, more = {}) => ({
  useCaseId, test: `tests/${useCaseId}.test.js`, type: 'white-box', result: 'failed', cause: 'app-bug', severity: 'high', expected: `Expected ${useCaseId}`, actual: `Actual ${useCaseId}`,
  reproduce: ['Look'], suggestedFix: 'a.js:1 - fix it', lesson: 'boundary-values', commit: null, ranAt: '2030-01-01T00:00:00.000Z', ...more,
});
function project(t, results, useCases = [useCase('UC-001'), useCase('UC-002')]) {
  const dir = folder({ 'a.js': '', 'package.json': { name: 'shop' }, '.qa-mentor/usecases.json': { schemaVersion: 1, useCases }, '.qa-mentor/results.json': { schemaVersion: 1, results } });
  t.after(() => remove(dir));
  const page = (name) => readFileSync(join(dir, '.qa-mentor', 'lessons', name), 'utf8');
  return { dir, page, learn: (...args) => script('learn.mjs', dir, ...args) };
}

for (const id of LESSONS) {
  test(`${id}: has all its parts and works offline`, () => {
    const lesson = loadLesson(id);
    const html = renderLesson(id, null, null);
    assert.ok(lesson.steps.length >= 5 && lesson.steps.length <= 7);
    assert.equal(lesson.question.options.filter((o) => o.correct).length, 1);
    for (const s of lesson.steps) assert.ok(s.text.split(' ').length <= 50, `too long: ${s.title}`);
    assert.doesNotMatch(html, /\{\{|undefined|\[object/);
    // Every label is used in the drawing.
    for (const name of Object.keys(lesson.labels)) assert.ok(readFileSync(join(PLUGIN, 'lessons', 'scenes', `${id}.svg`), 'utf8').includes(`{{${name}}}`), name);
    // No text in the drawing itself, so a translation needs only a new folder.
    assert.doesNotMatch(readFileSync(join(PLUGIN, 'lessons', 'scenes', `${id}.svg`), 'utf8').replace(/<style>[^]*?<\/style>|<!--[^]*?-->/g, ''), />\s*(?!cm &gt;)[a-z]{2,}[^<]*</i);
    assert.doesNotMatch(html, /https?:|@import|<link|<img/);
    const code = /<script>([^]*?)<\/script>/.exec(html)[1];
    assert.ok(html.includes(`script-src 'sha256-${createHash('sha256').update(code).digest('base64')}'`));
    assert.match(html, /this is an example/);
  });
}

test('shows the problem of the user, and which test found it', (t) => {
  const p = project(t, [bug('UC-001'), bug('UC-002', { lesson: 'regression' })]);
  assert.match(p.learn('list').out, /boundary-values[^]*In this app:\n {4}UC-001 Title UC-001\n[^]*In this app: no problem[^]*UC-002 Title UC-002/);
  assert.match(p.learn('build', 'uc-002').out, /Old features can break too[^]*from this app/);
  const html = p.page('regression-uc-002.html');
  assert.match(html, /Actual UC-002[^]*tests\/UC-002\.test\.js/);
  assert.doesNotMatch(html, /this is an example/);
  assert.match(p.learn('build', 'boundary-values').out, /UC-001/);
  assert.match(p.learn('build', 'black-box-vs-white-box').out, /an example/);
  assert.ok(readFileSync(join(p.dir, '.gitignore'), 'utf8').includes('.qa-mentor/*'));
});

test('refuses unknown names, also when they look like a path', (t) => {
  const p = project(t, []);
  for (const name of ['UC-001', 'nothing', '../ui', 'constructor']) {
    const r = p.learn('build', name);
    assert.equal(r.code, 1, name);
    assert.match(r.err, /Lessons: boundary-values/);
  }
});

test('a project that does not use qa-mentor stays untouched', (t) => {
  const dir = folder({ 'a.js': '' });
  t.after(() => remove(dir));
  assert.equal(script('learn.mjs', dir, 'build', 'regression').code, 0);
  assert.deepEqual(readdirSync(dir), ['a.js']);
});

test('text from the project can never become part of the lesson', (t) => {
  const p = project(t, [bug('UC-001', { expected: EVIL, actual: EVIL, suggestedFix: EVIL, test: EVIL })], [useCase('UC-001', EVIL)]);
  assert.equal(p.learn('build', 'UC-001').code, 0);
  const html = p.page('boundary-values-uc-001.html');
  assert.equal(html.match(/<script/g).length, 1);
  assert.doesNotMatch(html, /<img/);
});

test('every "Learn why" on the dashboard opens its own lesson, and the lesson leads back', (t) => {
  const p = project(t, [bug('UC-001'), bug('UC-001', { test: 'tests/b.test.js', suggestedFix: 'a.js:9 - other', actual: 'Second problem' }), bug('UC-002', { lesson: 'regression' })]);
  assert.equal(script('dashboard.mjs', p.dir, 'build').code, 0);
  const links = [...readFileSync(join(p.dir, '.qa-mentor/dashboard.html'), 'utf8').matchAll(/href="(lessons\/[^"]+)">Learn why/g)].map((m) => m[1]);
  assert.deepEqual(links, ['lessons/boundary-values-uc-001.html', 'lessons/boundary-values-uc-001-2.html', 'lessons/regression-uc-002.html']);
  for (const link of links) assert.ok(existsSync(join(p.dir, '.qa-mentor', link)), link);
  assert.match(p.page('boundary-values-uc-001-2.html'), /Second problem/);
  assert.match(p.page('regression-uc-002.html'), /href="\.\.\/dashboard\.html"/);
});

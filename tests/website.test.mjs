// Checks every lesson of the course: complete, and every scene can be read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const dir = new URL('../website/', import.meta.url);
const read = (name) => readFileSync(new URL(name, dir), 'utf8');
const files = readdirSync(new URL('lessons/', dir)).map((f) => `lessons/${f}`);
const canvas = { getContext: () => ({ measureText: (t) => ({ width: t.length * 8 }) }) };
const context = vm.createContext({ document: { createElement: () => canvas }, matchMedia: () => ({ matches: false }) });
vm.runInContext(['scene.js', 'course.js', ...files, 'labs.js'].map(read).join('\n') + '\nthis.out = { COURSE, Scene, LABS };', context);
const { COURSE, Scene, LABS } = context.out;
const lessons = COURSE.flatMap((c) => [...c.lessons]);

test('index.html loads every lesson file', () => {
  for (const f of files) assert.ok(read('index.html').includes(`src="${f}"`), f);
});

test('every lesson has its own address, a summary and text in each step', () => {
  assert.equal(new Set(lessons.map((l) => l.slug)).size, lessons.length);
  for (const l of lessons) {
    assert.ok(l.summary, l.title);
    for (const s of l.steps) assert.ok(s.text.length || s.question, `${l.title}: ${s.title}`);
  }
});

test('every lesson ends with a question that has one right answer and a reply for each answer', () => {
  for (const l of lessons) {
    const { question, options } = l.steps.at(-1);
    assert.ok(question, l.title);
    assert.equal(options.length, 3, l.title);
    assert.equal(options.filter((o) => o.right).length, 1, l.title);
    assert.ok(options.every((o) => o.reply), l.title);
  }
});

test('every scene can be read and is not empty', () => {
  for (const l of lessons) {
    const state = Scene.empty();
    for (const s of l.steps) {
      assert.doesNotThrow(() => Scene.apply(state, s.scene), `${l.title}: ${s.title}`);
      assert.ok(state.nodes.size, `${l.title}: ${s.title}`);
    }
  }
});

test('every experiment is used, and works for the lowest and highest values', () => {
  const used = lessons.flatMap((l) => l.steps.map((s) => s.lab).filter(Boolean));
  assert.deepEqual([...used].sort(), Object.keys(LABS).sort());
  for (const [name, def] of Object.entries(LABS)) {
    for (const end of ['min', 'max']) {
      const v = {}, memo = def.memory?.();
      for (const c of def.controls) if (c.type !== 'button') v[c.id] = c.type === 'range' ? c[end] : end === 'max';
      for (const act of [false, true]) {
        const out = def.run(v, memo, act);
        assert.ok(out.say, name);
        assert.ok(Scene.apply(Scene.empty(), out.scene).nodes.size, name);
      }
    }
  }
});

test('the boundary experiment shows its bug only at exactly $50.00', () => {
  const wrong = [];
  for (let total = 4900; total <= 5100; total++) if (LABS.boundary.run({ total }).tone === 'good') wrong.push(total);
  assert.deepEqual(wrong, [5000]);
});

test('every chapter has a colour, a sentence and a picture for the home page', () => {
  for (const c of COURSE) {
    assert.ok(read('style.css').includes(`--${c.colour}:`), c.name);
    assert.ok(c.about, c.name);
    assert.match(Scene.picture(...c.picture), /^<svg/);
  }
});

test('the numbers on the home page are true', () => {
  const page = read('index.html');
  assert.ok(page.includes(`${lessons.length} short animated lessons`));
  assert.ok(page.includes(`course of ${lessons.length} animated lessons`));
});

test('a shared link has a picture of the right size, and the page leads to GitHub', () => {
  const page = read('index.html');
  assert.match(page, /property="og:image" content="https:\/\/[^"]+\/share\.png"/);
  const png = readFileSync(new URL('share.png', dir));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  assert.match(page, /<header>[^]*id="code" href="https:\/\/github\.com\/BelghithSemer\/QA-Mentor"[^]*<\/header>/);
});

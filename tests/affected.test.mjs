import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { folder, remove, script } from './helpers.mjs';

const useCase = (id, files, more = {}) => ({
  id, feature: 'F', title: `Title ${id}`, actor: 'Visitor', preconditions: [], steps: ['Do it'], expected: 'It works', priority: 'high', status: 'confirmed', files, ...more,
});
const USE_CASES = [
  useCase('UC-001', ['app/cart/page.tsx']),
  useCase('UC-002', ['app/checkout/page.tsx']),
  useCase('UC-003', ['app/orders/[id]/page.tsx']),
  useCase('UC-004', ['app/about/page.tsx']),
];
const APP = {
  'package.json': { dependencies: { next: '16.0.0' } },
  // Comments, a trailing comma and "/*" inside a text, as in many real projects.
  'tsconfig.json': '{ // settings\n "compilerOptions": { "paths": { "@/*": ["./*"], }, }, "include": ["**/*.ts"] }',
  'app/layout.tsx': "import './globals.css';",
  'app/globals.css': '',
  'app/cart/page.tsx': "import { total } from '@/lib/cart';",
  'app/checkout/page.tsx': "fetch('/api/orders', { method: 'POST' });",
  'app/orders/layout.tsx': '',
  'app/orders/[id]/page.tsx': 'fetch(`/api/orders/${id}`);',
  'app/about/page.tsx': '',
  'app/(shop)/api/orders/route.ts': "import { save } from '../../../../lib/orders.js';",
  'app/api/orders/[id]/route.ts': "export { save } from '@/lib/one';",
  'lib/cart.ts': "import { price } from './price';",
  'lib/price/index.ts': '',
  'lib/orders.ts': '',
  'lib/one.ts': '',
  'lib/unused.ts': '',
  'README.md': '',
  'public/logo.png': '',
};

function repo(t, { files = APP, useCases = USE_CASES } = {}) {
  const dir = folder({ ...files, '.qa-mentor/usecases.json': { schemaVersion: 1, useCases } });
  t.after(() => remove(dir));
  const git = (...args) => { const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
  const commit = () => { git('add', '-A'); git('-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '--allow-empty', '-m', 'x'); };
  git('init', '-q', '-b', 'main');
  commit();
  const write = (name, text = 'changed') => { mkdirSync(dirname(join(dir, name)), { recursive: true }); writeFileSync(join(dir, name), typeof text === 'string' ? text : JSON.stringify(text)); };
  const show = (...args) => {
    const r = script('affected.mjs', dir, 'show', ...args);
    return { ...r, ids: /^To test: (.*)$/m.exec(r.out)?.[1].split(' ').map((id) => Number(id.slice(3))) ?? [] };
  };
  return { dir, git, commit, write, show };
}

const cases = {
  'a file named by a use case': ['app/cart/page.tsx', [1]],
  'a file behind two imports and an index file': ['lib/price/index.ts', [1]],
  'code behind an API route that a page calls by address': ['lib/orders.ts', [2]],
  'code behind an API route with an id': ['lib/one.ts', [3]],
  'the layout of one folder': ['app/orders/layout.tsx', [3]],
  'styles in the root layout': ['app/globals.css', [1, 2, 3, 4]],
  'packages': ['package.json', [1, 2, 3, 4]],
  'middleware': ['middleware.ts', [1, 2, 3, 4]],
  'a file that nothing seems to use': ['lib/unused.ts', [1, 2, 3, 4]],
  'an unknown kind of file': ['prisma/schema.prisma', [1, 2, 3, 4]],
  'documentation': ['README.md', []],
  'an image': ['public/logo.png', []],
  'a new page': ['app/coupons/page.tsx', []],
};
for (const [name, [file, expected]] of Object.entries(cases)) {
  test(`change in ${name} chooses ${expected.length ? expected.join(', ') : 'nothing'}`, (t) => {
    const r = repo(t);
    r.write(file, file === 'package.json' ? { dependencies: { next: '16.0.1' } } : APP[file] ? `${APP[file]}\n// new` : '// new');
    const { ids, out } = r.show();
    assert.deepEqual(ids, expected, out);
    if (file === 'app/coupons/page.tsx') assert.match(out, /needs a new use case:\n {2}app\/coupons\/page\.tsx/);
  });
}

test('a deleted file still counts, for everything that used it', (t) => {
  const r = repo(t);
  rmSync(join(r.dir, 'lib/cart.ts'));
  assert.ok(r.show().ids.includes(1));
});

test('imports that cannot be followed are always tested', (t) => {
  const r = repo(t, { files: { ...APP, 'app/about/page.tsx': 'const x = await import(name);' } });
  r.write('lib/orders.ts');
  assert.deepEqual(r.show().ids, [2, 4]);
});

test('a changed test and its helper choose the use case in the test', (t) => {
  const r = repo(t, { files: { ...APP, 'tests/help.ts': '', 'tests/a.spec.ts': "import './help';\nimport { test } from '@playwright/test';\ntest('UC-004 about', () => {});" } });
  r.write('tests/help.ts');
  const { ids, out } = r.show();
  assert.deepEqual(ids, [4]);
  assert.match(out, /Tests: black-box/);
  assert.doesNotMatch(out, /no use case names/);
});

test('a page opened by a test chooses its use case, even when the use case does not name the page', (t) => {
  const r = repo(t, { files: { ...APP, 'app/help/page.tsx': '', 'tests/a.spec.ts': "import { test } from '@playwright/test';\ntest('UC-004 help', ({ page }) => page.goto('/help'));" } });
  r.write('app/help/page.tsx');
  assert.deepEqual(r.show().ids, [4]);
});

test('a changed use case is chosen, unconfirmed ones are named as skipped, rejected ones are left out', (t) => {
  const r = repo(t);
  r.write('.qa-mentor/usecases.json', { schemaVersion: 1, useCases: [
    { ...USE_CASES[0], expected: 'Something else' }, USE_CASES[1], { ...USE_CASES[2], priority: 'low' },
    { ...USE_CASES[3], status: 'rejected' }, useCase('UC-005', ['app/cart/page.tsx'], { status: 'unconfirmed' })] });
  const { ids, out } = r.show();
  assert.deepEqual(ids, [1]);
  assert.match(out, /skipped: UC-005/);
});

test('compares with the last commit, the main branch or a chosen commit', (t) => {
  const r = repo(t);
  r.write('app/cart/page.tsx'); r.commit();
  assert.deepEqual(r.show().ids, [1]);
  assert.match(r.show().out, /the last commit/);
  r.git('checkout', '-q', '-b', 'feature');
  r.write('app/checkout/page.tsx'); r.commit();
  r.write('app/about/page.tsx');
  assert.deepEqual(r.show().ids, [2, 4]);
  assert.deepEqual(r.show('--since', 'main~1').ids, [1, 2, 4]);
  assert.equal(r.show('--since', 'nowhere').code, 1);
  assert.equal(r.show('--since', '--output=x').code, 1);
});

test('works in a folder of a bigger repository, with unusual names', (t) => {
  const files = Object.fromEntries(Object.entries(APP).map(([k, v]) => [`my app/${k}`, v]));
  const r = repo(t, { files: { ...files, 'my app/.qa-mentor/usecases.json': { schemaVersion: 1, useCases: [...USE_CASES, useCase('UC-005', ['lib/é "x.ts'.replace('"', '')])] }, 'shared/a.ts': '' } });
  const show = () => script('affected.mjs', join(r.dir, 'my app'), 'show').out;
  r.write('my app/lib/é x.ts');
  assert.match(show(), /To test: UC-005\n/);
  r.write('shared/a.ts');
  assert.match(show(), /\.\.\/shared\/a\.ts is outside this folder/);
});

test('says clearly when there is no git', (t) => {
  const dir = folder({ 'package.json': {}, '.qa-mentor/usecases.json': { schemaVersion: 1, useCases: USE_CASES } });
  t.after(() => remove(dir));
  assert.match(script('affected.mjs', dir, 'show').err, /needs git/);
});

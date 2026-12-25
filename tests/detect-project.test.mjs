import assert from 'node:assert/strict';
import { test } from 'node:test';
import { folder, remove, sampleApp, script } from './helpers.mjs';

function detect(t, files) {
  const dir = files ? folder(files) : sampleApp();
  t.after(() => remove(dir));
  const r = script('detect-project.mjs', dir);
  return { code: r.code, ...JSON.parse(r.out) };
}

test('supports a Next.js TypeScript app', (t) => {
  const r = detect(t);
  assert.deepEqual([r.code, r.supported, r.type, r.language], [0, true, 'nextjs', 'typescript']);
});

test('supports a Node.js server and finds its test runner and folder', (t) => {
  const r = detect(t, {
    'package.json': { dependencies: { express: '5' }, devDependencies: { jest: '30' } },
    'test/a.js': '',
  });
  assert.deepEqual([r.code, r.type, r.language, r.testRunner, r.testFolders], [0, 'nodejs', 'javascript', 'jest', ['test']]);
});

test('reads package.json saved with a byte order mark', (t) => {
  assert.equal(detect(t, { 'package.json': '\uFEFF{"dependencies":{"next":"16"}}' }).supported, true);
});

test('names the supported apps inside a workspace', (t) => {
  const r = detect(t, {
    'package.json': { workspaces: ['apps/*'] },
    'apps/web/package.json': { dependencies: { next: '16' } },
    'apps/ui/package.json': {},
  });
  assert.deepEqual([r.code, r.apps], [2, ['apps/web']]);
});

const unsupported = {
  'a Python project': { 'requirements.txt': 'django', 'manage.py': '' },
  'a browser-only React app': { 'package.json': { scripts: { dev: 'vite' }, dependencies: { react: '19' } } },
  'an Expo app': { 'package.json': { dependencies: { expo: '54' } } },
  'a broken package.json': { 'package.json': '{' },
};
for (const [name, files] of Object.entries(unsupported)) {
  test(`refuses ${name} with a reason`, (t) => {
    const r = detect(t, files);
    assert.deepEqual([r.code, r.supported], [2, false]);
    assert.ok(r.reason);
  });
}

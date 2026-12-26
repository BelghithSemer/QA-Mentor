// Says whether qa-mentor supports the project in the current folder.
// Prints JSON. Exit code 0 = supported, 2 = not supported.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const SERVERS = ['express', 'fastify', 'koa', 'hono', '@nestjs/core', '@hapi/hapi'];
const OTHER = {
  expo: 'Expo', 'react-native': 'React Native', electron: 'Electron', nuxt: 'Nuxt',
  '@sveltejs/kit': 'SvelteKit', astro: 'Astro', '@angular/core': 'Angular',
  '@remix-run/react': 'Remix', '@react-router/dev': 'React Router framework',
};
const RUNNERS = ['vitest', 'jest', 'mocha', 'ava'];
const TEST_FOLDERS = ['tests', 'test', '__tests__', 'e2e', 'src/__tests__'];

function readPackage(dir) {
  // Some editors save package.json with a byte order mark, which JSON.parse refuses.
  return JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8').replace(/^\uFEFF/, ''));
}

function workspaceFolders(dir, pkg) {
  const patterns = Array.isArray(pkg.workspaces) ? pkg.workspaces : pkg.workspaces?.packages ?? [];
  // A pnpm workspace lists its folders in YAML; the usual ones are enough for a hint.
  if (existsSync(join(dir, 'pnpm-workspace.yaml'))) patterns.push('apps/*', 'packages/*');
  const folders = patterns.flatMap((p) => {
    if (!p.endsWith('/*')) return [p];
    const parent = p.slice(0, -2);
    if (!existsSync(join(dir, parent))) return [];
    return readdirSync(join(dir, parent), { withFileTypes: true })
      .filter((e) => e.isDirectory()).map((e) => `${parent}/${e.name}`);
  });
  return [...new Set(folders)].filter((f) => existsSync(join(dir, f, 'package.json')));
}

export function detect(dir) {
  const no = (reason, extra = {}) => ({ supported: false, reason, ...extra });
  if (!existsSync(join(dir, 'package.json'))) {
    return no('There is no package.json here. qa-mentor supports only Next.js and Node.js projects for now.');
  }
  let pkg;
  try { pkg = readPackage(dir); } catch { return no('package.json is not valid JSON.'); }

  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const facts = {
    language: existsSync(join(dir, 'tsconfig.json')) || deps.typescript ? 'typescript' : 'javascript',
    testRunner: RUNNERS.find((r) => deps[r]) ?? (/node --test/.test(pkg.scripts?.test ?? '') ? 'node:test' : null),
    playwright: Boolean(deps['@playwright/test']),
    testFolders: TEST_FOLDERS.filter((f) => existsSync(join(dir, f))),
  };

  const other = Object.keys(OTHER).find((name) => deps[name]);
  if (other) return no(`This is a ${OTHER[other]} project. qa-mentor supports only Next.js and Node.js projects for now.`);
  if (deps.next) return { supported: true, type: 'nextjs', ...facts };

  const runsNode = Object.entries(pkg.scripts ?? {})
    .some(([name, cmd]) => /^(start|dev|serve)$/.test(name) && /\b(node|nodemon|tsx|ts-node)\b/.test(cmd));
  if (SERVERS.some((s) => deps[s]) || runsNode || pkg.bin) return { supported: true, type: 'nodejs', ...facts };

  const apps = workspaceFolders(dir, pkg).filter((f) => detect(join(dir, f)).supported);
  if (apps.length) return no('This is a workspace with several packages. Run qa-mentor inside one of them.', { apps });
  return no('This does not look like a Next.js app or a Node.js server. qa-mentor supports only those for now.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = detect(process.cwd());
  console.log(JSON.stringify(result, null, 2));
  process.exitCode = result.supported ? 0 : 2;
}

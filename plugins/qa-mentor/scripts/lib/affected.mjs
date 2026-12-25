// Finds the use cases that a change can break, by following imports, API addresses and layouts.
// When it is not clear what a file does, it chooses more use cases, never fewer.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, posix as path, relative } from 'node:path';
import { fail, ROOT } from './store.mjs';

export const slashes = (p) => p.replaceAll('\\', '/');
const CODE = /\.[cm]?[jt]sx?$/;
const TEST = /\.(test|spec)\.[cm]?[jt]sx?$|(^|\/)__tests__\/.*\.[cm]?[jt]sx?$/;
const USE_CASE_FILE = '.qa-mentor/usecases.json';
// These cannot change what the app does.
const HARMLESS = /(^|\/)(\.github|\.vscode|\.idea|\.husky|\.qa-mentor)\/|(^|\/)(LICENSE|\.gitignore|\.gitattributes|\.editorconfig|\.nvmrc|\.prettier[^/]*|\.?eslint[^/]*)$|\.(md|txt|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf)$/i;
// Next.js loads these by itself, for every page.
const FOR_EVERY_PAGE = /^(src\/)?(middleware|proxy|instrumentation(-client)?)\.[jt]s$|\.config\.[cm]?[jt]s$|^(src\/)?pages\/_(app|document|error)\.[jt]sx?$/;
const ENTRY = /^(src\/)?(app\/(.*\/)?(page|route)|pages\/.*)\.[cm]?[jt]sx?$/;

// --- Files ---------------------------------------------------------------------------------------------------

function projectFiles() {
  const list = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) { if (!/^(node_modules|dist|build|coverage|\..*)$/.test(e.name)) walk(join(dir, e.name)); }
      else list.push(slashes(relative(ROOT, join(dir, e.name))));
    }
  };
  walk(ROOT);
  return list;
}
const textOf = (file) => readFileSync(join(ROOT, file), 'utf8');

/** All test files: [{ path, text, type }] */
export function testFiles(files = projectFiles()) {
  return files.filter((f) => TEST.test(f)).map((f) => {
    const text = textOf(f);
    return { path: f, text, type: /['"]@playwright\/test['"]/.test(text) ? 'black-box' : 'white-box' };
  });
}
export const mentions = (text, id) => new RegExp(`${id}(?!\\d)`).test(text);

// --- What a file depends on ----------------------------------------------------------------------------------

/** The import shortcuts of tsconfig.json, such as "@/*". */
function shortcuts(file = ['tsconfig.json', 'jsconfig.json'].find((f) => existsSync(join(ROOT, f)))) {
  if (!file || !existsSync(join(ROOT, file))) return { paths: {}, base: null };
  let config;
  try {
    // These files may contain comments and trailing commas.
    config = JSON.parse(textOf(file).replace(/^\uFEFF/, '').replace(/("(?:\\.|[^"\\])*")|\/\/.*|\/\*[^]*?\*\//g, '$1').replace(/,(\s*[}\]])/g, '$1'));
  } catch { return { paths: {}, base: null }; }
  const { paths, baseUrl } = config.compilerOptions ?? {};
  const parent = [config.extends ?? []].flat().filter((e) => e.startsWith('.')).map((e) => path.join(path.dirname(file), e.endsWith('.json') ? e : `${e}.json`)).at(-1);
  const inherited = parent && parent !== file ? shortcuts(parent) : { paths: {}, base: null };
  const base = baseUrl === undefined ? inherited.base : path.join(path.dirname(file), baseUrl);
  if (!paths) return { paths: inherited.paths, base };
  const from = baseUrl === undefined ? path.dirname(file) : base;
  return { paths: Object.fromEntries(Object.entries(paths).map(([k, v]) => [k, v.map((p) => path.join(from, p))])), base };
}

function finder(files) {
  const known = new Set(files);
  const { paths, base } = shortcuts();
  const exists = (p) => {
    const plain = p.replace(/\.([cm]?)jsx?$/, '');
    const ends = ['', '.ts', '.tsx', '.js', '.jsx', '.mts', '.cts', '.mjs', '.cjs', '.json', '.d.ts'];
    const tries = [...ends.map((e) => p + e), ...ends.slice(1).map((e) => `${p}/index${e}`), ...(plain === p ? [] : ends.slice(1).map((e) => plain + e))];
    return tries.find((t) => known.has(t));
  };
  /** The file, null for a package, or undefined when a file of the project cannot be found. */
  return (name, from) => {
    if (name.startsWith('.')) {
      const target = path.join(path.dirname(from), name);
      // Changes outside this folder are handled on their own.
      return target.startsWith('..') ? null : exists(path.normalize(target).replace(/\/$/, ''));
    }
    for (const [pattern, targets] of Object.entries(paths)) {
      const [start, end = ''] = pattern.split('*');
      if (!(pattern.includes('*') ? name.startsWith(start) && name.endsWith(end) : name === pattern)) continue;
      const middle = name.slice(start.length, name.length - end.length);
      const found = targets.map((t) => exists(t.replace('*', () => middle))).find(Boolean);
      if (found) return found;
      if (pattern !== '*') return undefined;
    }
    if (base) { const found = exists(path.join(base, name)); if (found) return found; }
    return /^[@~]\/|^#/.test(name) ? undefined : null;
  };
}

const IMPORT = /\bfrom\s*['"]([^'"\n]+)['"]|\bimport\s*['"]([^'"\n]+)['"]|\b(?:import|require(?:\.resolve)?)\s*\(\s*(?:\/\*.*?\*\/\s*)?['"]([^'"\n]+)['"]|\bnew URL\(\s*['"](\.[^'"\n]+)['"]\s*,\s*import\.meta/g;
const UNCLEAR_IMPORT = /\b(?:import|require)\s*\(\s*(?!\/\*)[^'"\s)]|\brequire\.context\b|\bimport\.meta\.glob\b/;
const ADDRESS = /['"`](?:\$\{[^}]*\}|https?:\/\/[^/'"`\s]+)?(\/[^'"`\s?#]*)/g;

/** The address of a Next.js page or API route as a list of parts, or null. */
function addressOf(file) {
  const m = /^(?:src\/)?(?:app\/(.*?)\/?(page|route)|pages\/(.*?))\.[cm]?[jt]sx?$/.exec(file);
  if (!m) return null;
  const parts = (m[1] ?? m[3]).split('/').filter((p) => p && p !== 'index' && !/^(\(.*\)|@.*)$/.test(p));
  return { file, api: m[2] === 'route' || parts[0] === 'api', parts };
}
function sameAddress(parts, text) {
  // "/api/orders/" + id has an unknown last part.
  const given = (text.endsWith('/') && text !== '/' ? `${text}\${}` : text).split('/').filter(Boolean);
  for (const [i, part] of parts.entries()) {
    if (/^\[\[?\.\.\./.test(part)) return given.length > i || part.startsWith('[[');
    if (i >= given.length || !(part.startsWith('[') || part === given[i] || given[i].includes('${'))) return false;
  }
  return given.length === parts.length;
}

/** usedBy: file -> files that depend on it. unclear: files whose dependencies cannot be known. */
function graph(files) {
  const find = finder(files);
  const pages = files.map(addressOf).filter(Boolean);
  const usedBy = new Map(files.map((f) => [f, new Set()]));
  const unclear = new Set();
  for (const file of files.filter((f) => CODE.test(f) && !f.endsWith('.d.ts'))) {
    const text = textOf(file);
    if (UNCLEAR_IMPORT.test(text)) unclear.add(file);
    for (const m of text.matchAll(IMPORT)) {
      const target = find(m[1] ?? m[2] ?? m[3] ?? m[4], file);
      if (target) usedBy.get(target).add(file);
      else if (target === undefined) unclear.add(file);
    }
    // Code calls API routes by address. Tests also open pages by address.
    const reachable = TEST.test(file) ? pages : pages.filter((p) => p.api);
    if (reachable.length) for (const [, address] of text.matchAll(ADDRESS)) {
      for (const p of reachable) if (p.file !== file && sameAddress(p.parts, address)) usedBy.get(p.file).add(file);
    }
    // A page is shown inside the layouts of the folders above it.
    if (/^(src\/)?app\/(.*\/)?page\./.test(file)) {
      for (const f of files) if (/(^|\/)(layout|template|loading|error|not-found|default)\.[jt]sx?$/.test(f) && `${path.dirname(file)}/`.startsWith(`${path.dirname(f)}/`)) usedBy.get(f).add(file);
    }
  }
  return { usedBy, unclear };
}

// --- Which use cases -----------------------------------------------------------------------------------------

/**
 * changes: { files: [path], oldUseCases: [use case] }
 * Returns { chosen: Map(use case -> reason), everything: reason or null, unknown: [path] }
 */
export function affected({ files: changed, oldUseCases = [] }, useCases) {
  const files = projectFiles();
  const tests = testFiles(files);
  const { usedBy, unclear } = graph(files);
  const active = useCases.filter((u) => u.status !== 'rejected');
  const chosen = new Map();
  let everything = null;
  const choose = (u, reason) => { if (!chosen.has(u)) chosen.set(u, reason); };

  for (const file of changed) {
    if (file === USE_CASE_FILE) {
      const essence = ({ title, preconditions, steps, expected, status }) => JSON.stringify([title, preconditions, steps, expected, status]);
      for (const u of active) {
        const old = oldUseCases.find((o) => o.id === u.id);
        if (!old || essence(old) !== essence(u)) choose(u, 'the use case itself changed');
      }
      continue;
    }
    if (file.startsWith('../')) {
      if (!HARMLESS.test(file)) everything ??= `${file} is outside this folder`;
      continue;
    }
    const linked = active.some((u) => u.files.includes(file)) || usedBy.get(file)?.size;
    if (HARMLESS.test(file) && !linked) continue;
    if (FOR_EVERY_PAGE.test(file)) { everything ??= `${file} is used by the whole app`; continue; }

    const reached = new Set([file, ...unclear]);
    for (const f of reached) for (const user of usedBy.get(f) ?? []) reached.add(user);
    let direct = false;
    for (const u of active) {
      const where = u.files.find((f) => reached.has(f)) ?? tests.find((t) => reached.has(t.path) && mentions(t.text, u.id))?.path;
      if (!where) continue;
      if (where !== file && unclear.has(where)) choose(u, `${where} loads files in a way that cannot be followed`);
      else { direct = true; choose(u, where === file ? file : `${file}, used by ${where}`); }
    }
    // A page or test that nothing refers to stands alone. For anything else, the effect is not known.
    if (!direct && !(ENTRY.test(file) || TEST.test(file))) everything ??= `it is not clear what ${file} is used for`;
  }
  if (everything) for (const u of active) choose(u, everything);
  const unknown = changed.filter((f) => CODE.test(f) && !TEST.test(f) && !FOR_EVERY_PAGE.test(f) && files.includes(f)
    && !HARMLESS.test(f) && !/(^|\/)(tests?|e2e|__tests__|__mocks__)\//.test(f) && !useCases.some((u) => u.files.includes(f)));
  return { chosen, everything, unknown };
}

// --- Git -----------------------------------------------------------------------------------------------------

function git(...args) {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28 });
  return r.status === 0 ? r.stdout : null;
}
const EMPTY = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';

/** Without options: everything on this branch that is not on the main branch, and what is not committed yet. */
export function changes({ staged = false, since } = {}) {
  const top = git('rev-parse', '--show-toplevel')?.trim();
  if (!top) fail('This needs git, and this folder is not in a git repository.');
  const prefix = git('rev-parse', '--show-prefix').trim();
  const list = (...args) => (git(...args) ?? '').split('\0').filter(Boolean);
  const here = (file) => (file.startsWith(prefix) ? file.slice(prefix.length) : `../${file}`);

  let base = 'HEAD';
  let compared = 'the files that are about to be committed';
  if (since) {
    if (since.startsWith('-') || git('rev-parse', '--verify', '--quiet', `${since}^{commit}`) === null) fail(`Git does not know "${since}".`);
    base = since;
    compared = `everything since ${since}`;
  } else if (!staged) {
    const dirty = Boolean(git('status', '--porcelain')?.trim());
    const branch = git('symbolic-ref', '--short', 'HEAD')?.trim();
    const main = ['origin/HEAD', 'main', 'master'].find((b) => git('rev-parse', '--verify', '--quiet', b) !== null);
    const mainName = main && (main === 'origin/HEAD' ? git('rev-parse', '--abbrev-ref', main)?.trim() : main);
    const start = main && branch !== mainName ? git('merge-base', 'HEAD', main)?.trim() : null;
    if (start && start !== git('rev-parse', 'HEAD')?.trim()) { base = start; compared = `this branch compared with ${mainName}${dirty ? ', and changes that are not committed' : ''}`; }
    else if (dirty) compared = 'changes that are not committed';
    else { base = 'HEAD~1'; compared = 'the last commit'; }
  }
  if (git('rev-parse', '--verify', '--quiet', base) === null) base = EMPTY;
  const files = staged
    ? list('diff', '--cached', '--name-only', '--no-renames', '-z', base)
    : [...list('diff', '--name-only', '--no-renames', '-z', base), ...list('ls-files', '--others', '--exclude-standard', '--full-name', '-z', '--', top)];
  let oldUseCases = [];
  try { oldUseCases = JSON.parse(git('show', `${base}:${prefix}${USE_CASE_FILE}`)).useCases ?? []; } catch { /* new or not valid */ }
  return { files: [...new Set(files)].map(here).sort(), oldUseCases: oldUseCases ?? [], compared };
}
export const gitFolders = () => {
  const top = git('rev-parse', '--show-toplevel')?.trim();
  if (!top) fail('This needs git, and this folder is not in a git repository.');
  return { top, prefix: git('rev-parse', '--show-prefix').trim(), git };
};

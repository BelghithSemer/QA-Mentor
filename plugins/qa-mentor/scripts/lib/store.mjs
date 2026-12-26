// Reading and writing the files in .qa-mentor/, always checked against the schemas.
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { validateResults, validateUseCases } from './validators.mjs';

export const ROOT = process.cwd();
export const DATA = join(ROOT, '.qa-mentor');
export const DRAFT = join(DATA, 'draft.json');
export const USE_CASES = join(DATA, 'usecases.json');
export const RESULTS = join(DATA, 'results.json');
// Failures seen by the runner that still need a cause.
export const PENDING = join(DATA, 'pending.json');

export class UserError extends Error {}
export const fail = (message) => { throw new UserError(message); };
export const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

export function readJson(path) {
  try { return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, '')); }
  catch (e) { fail(`Cannot read ${relative(ROOT, path)}: ${e.message}`); }
}

export function writeJson(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  // Write next to the file, then swap, so a crash never leaves half a file.
  writeFileSync(`${path}.tmp`, JSON.stringify(data, null, 2) + '\n');
  renameSync(`${path}.tmp`, path);
}

function check(validate, data) {
  if (validate(data)) return;
  fail('Not valid:\n' + validate.errors.filter((e) => e.keyword !== 'if').map((e) => {
    const extra = e.params.additionalProperty ?? e.params.allowedValues?.join(', ');
    return `  ${e.instancePath || '/'} ${e.message}${extra ? ` (${extra})` : ''}`;
  }).join('\n'));
}

function checkUseCases(data) {
  check(validateUseCases, data);
  const seen = new Set();
  for (const { id } of data.useCases) {
    if (seen.has(id)) fail(`Not valid: the id ${id} is used twice.`);
    seen.add(id);
  }
}

export function loadUseCases() {
  if (!existsSync(USE_CASES)) return { schemaVersion: 1, useCases: [] };
  const data = readJson(USE_CASES);
  checkUseCases(data);
  return data;
}
export function saveUseCases(data) {
  checkUseCases(data);
  writeJson(USE_CASES, data);
}

export function loadResults() {
  if (!existsSync(RESULTS)) return { schemaVersion: 1, results: [] };
  const data = readJson(RESULTS);
  check(validateResults, data);
  return data;
}
export function saveResults(data) {
  check(validateResults, data);
  writeJson(RESULTS, data);
}

export const loadPending = () => (existsSync(PENDING) ? readJson(PENDING) : []);
export const savePending = (list) => writeJson(PENDING, list);
export const sameTest = (a, b) => a.useCaseId === b.useCaseId && a.test === b.test;

/** Results, screenshots and pages stay out of git. The use cases stay in. */
export function ignoreResults() {
  const file = join(ROOT, '.gitignore');
  const text = existsSync(file) ? readFileSync(file, 'utf8') : '';
  if (text.includes('.qa-mentor/*')) return;
  appendFileSync(file, `${text && !text.endsWith('\n') ? '\n' : ''}\n# qa-mentor results\n.qa-mentor/*\n!.qa-mentor/usecases.json\n`);
}

/** Uses the function on every text inside a value, for example to hide secrets that got into the results. */
export function clean(value, change) {
  if (typeof value === 'string') return change(value);
  if (Array.isArray(value)) return value.map((v) => clean(v, change));
  if (isObject(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clean(v, change)]));
  return value;
}

/** Runs a command line tool and shows user mistakes without a stack trace. */
export async function cli(commands, help) {
  const [command, ...args] = process.argv.slice(2);
  try {
    if (!Object.hasOwn(commands, command ?? '')) fail(help);
    await commands[command](args);
  } catch (e) {
    if (!(e instanceof UserError)) throw e;
    console.error(e.message);
    process.exitCode = 1;
  }
}

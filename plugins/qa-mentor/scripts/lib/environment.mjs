// Decides whether the project's settings are safe for tests. Only names and a verdict leave this file, never values.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

// The order Next.js uses in development, with .env.test first so a test database can replace the normal one.
const TEST_FILES = ['.env.test.local', '.env.test'];
const FILES = [...TEST_FILES, '.env.development.local', '.env.local', '.env.development', '.env'];

const LOCAL = /^(localhost|.*\.localhost|127(\.\d+){3}|0\.0\.0\.0|\[?::1\]?|host\.docker\.internal)$/i;
const DATABASE_URL = /^(postgres|postgresql|mysql|mariadb|mongodb|mongodb\+srv|redis|rediss|sqlserver|mssql|libsql|prisma|prisma\+postgres|file|sqlite):/i;
const DATABASE_NAME = /(^|_)(DB|DATABASE|POSTGRES|PG|MYSQL|MONGO|MONGODB|REDIS|SQLITE)(_|$)/i;
const HOST_NAME = /(^|_|PG)HOST(NAME)?$/i;
const LIVE_KEY = /^(sk|pk|rk)_live_/;

function read(dir, files) {
  const values = {};
  for (const file of files) {
    if (!existsSync(join(dir, file))) continue;
    for (const [name, value] of Object.entries(parseEnv(readFileSync(join(dir, file), 'utf8')))) {
      values[name] ??= { value, from: file };
    }
  }
  return values;
}

function verdict(name, value) {
  if (!value) return null;
  if (LIVE_KEY.test(value)) return { kind: 'service', place: 'live' };
  const database = DATABASE_URL.test(value) || (DATABASE_NAME.test(name) && /URL|URI|HOST|DSN|CONNECTION/i.test(name));
  const kind = database ? 'database' : 'service';
  if (/^(file|sqlite):/i.test(value)) return { kind, place: 'local', test: /test|:memory:/i.test(value) };

  let host = null;
  let test = false;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
    // Database addresses may list several hosts, which URL() refuses.
    const authority = value.replace(/^[^:]+:\/\//, '').split(/[/?#]/)[0].split('@').pop();
    const hosts = authority.split(',').map((h) => h.replace(/:\d+$/, ''));
    host = hosts.find((h) => !LOCAL.test(h)) ?? hosts[0];
    test = /test/i.test(value.split(/[?#]/)[0].split('/').pop());
  } else if (HOST_NAME.test(name)) {
    host = value.replace(/:\d+$/, '');
  } else {
    return database ? { kind, place: 'unknown' } : null;
  }
  if (!host || /\$/.test(host)) return { kind, place: 'unknown' };
  return { kind, place: LOCAL.test(host) ? 'local' : 'remote', test };
}

/** Settings that could reach something real: [{ name, from, kind, place, risk }] */
export function inspect(dir, allowed = []) {
  const shell = Object.fromEntries(Object.entries(process.env).map(([name, value]) => [name, { value, from: 'your shell' }]));
  const fromFiles = read(dir, FILES);
  const testValues = read(dir, TEST_FILES);
  const found = [];
  // Shell variables matter only when the project uses that name or they point to a database.
  const names = new Set([...Object.keys(fromFiles), ...Object.keys(shell).filter((n) => DATABASE_NAME.test(n))]);
  for (const name of [...names].sort()) {
    const { value, from } = testValues[name] ?? shell[name] ?? fromFiles[name];
    const v = verdict(name, value);
    if (!v) continue;
    let risk = null;
    if (v.place === 'live') risk = 'is a live key of a real service';
    else if (v.place === 'remote') risk = `points to a ${v.kind} that is not on this computer`;
    else if (v.place === 'unknown') risk = `sets a ${v.kind}, but it is not clear where it is`;
    else if (v.kind === 'database' && !v.test) risk = 'points to a local database that is not named as a test database, so its data could be changed or deleted';
    found.push({ name, from, kind: v.kind, place: v.place, risk: allowed.includes(name) ? null : risk });
  }
  return found;
}

/** Values from .env.test, to give to the app and the tests. */
export function testEnvironment(dir) {
  return Object.fromEntries(Object.entries(read(dir, TEST_FILES)).map(([name, { value }]) => [name, value]));
}

/** Returns a function that hides every value of the project's .env files in a text. */
export function hideSecrets(dir) {
  const every = [...FILES, '.env.production', '.env.production.local'].flatMap((f) => Object.values(read(dir, [f])).map((v) => v.value));
  // Short values such as "true" or "3000" are not secrets and would damage normal text.
  const secrets = [...new Set(every)].filter((v) => v.length >= 8).sort((a, b) => b.length - a.length);
  return (text) => secrets.reduce((t, s) => t.replaceAll(s, '[hidden]'), String(text));
}

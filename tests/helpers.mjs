import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO = dirname(dirname(fileURLToPath(import.meta.url)));
export const PLUGIN = join(REPO, 'plugins', 'qa-mentor');
const FIXTURE = join(REPO, 'tests', 'fixtures', 'mini-booking');

export function folder(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'app-'));
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), typeof content === 'string' ? content : JSON.stringify(content));
  }
  return dir;
}

export function sampleApp() {
  const dir = folder();
  cpSync(FIXTURE, dir, { recursive: true, filter: (p) => !/node_modules|\.next/.test(p) });
  return dir;
}

export const remove = (dir) => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });

export function script(name, dir, ...args) {
  const r = spawnSync(process.execPath, [join(PLUGIN, 'scripts', name), ...args], { cwd: dir, encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

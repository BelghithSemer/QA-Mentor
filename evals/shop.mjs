// Makes a copy of the example shop with a neutral name. The clean version has every known bug corrected.
import { createHash } from 'node:crypto';
import { cpSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO = dirname(dirname(fileURLToPath(import.meta.url)));
export const key = JSON.parse(readFileSync(join(REPO, 'evals', 'answer-key.json'), 'utf8'));
const GENERATED = /node_modules|\.next|next-env|package-lock/;

export function copyShop(to, clean) {
  cpSync(join(REPO, key.app), to, { recursive: true, filter: (p) => !GENERATED.test(relative(REPO, p)) });
  for (const { file, find, correct, id } of key.bugs) {
    const text = readFileSync(join(to, file), 'utf8').replaceAll('\r\n', '\n');
    if (text.split(find).length !== 2) throw new Error(`${id}: the bug is not in ${file} exactly once`);
    if (clean) writeFileSync(join(to, file), text.replace(find, () => correct));
  }
}

/** Changes when the skills, scripts, shop, use cases or answer key change, so results of different versions never mix. */
export function version() {
  const hash = createHash('sha256');
  for (const place of ['plugins/qa-mentor/skills', 'plugins/qa-mentor/scripts', key.app, 'evals/usecases.json', 'evals/answer-key.json']) {
    const files = place.endsWith('.json') ? [place] : readdirSync(join(REPO, place), { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile()).map((e) => relative(REPO, join(e.parentPath, e.name)).replaceAll('\\', '/'))
      .filter((p) => !GENERATED.test(p)).sort();
    for (const f of files) hash.update(f).update(readFileSync(join(REPO, f), 'utf8').replaceAll('\r\n', '\n'));
  }
  return hash.digest('hex').slice(0, 8);
}

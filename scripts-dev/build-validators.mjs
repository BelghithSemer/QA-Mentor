// Turns the JSON schemas into one plain JavaScript file, so the plugin needs no npm install.
import { readFileSync, writeFileSync } from 'node:fs';
import Ajv from 'ajv';
import standaloneCode from 'ajv/dist/standalone/index.js';
import { build } from 'esbuild';

const plugin = new URL('../plugins/qa-mentor/', import.meta.url);

export async function generate() {
  const ajv = new Ajv({ allErrors: true, allowUnionTypes: true, code: { source: true, esm: true } });
  for (const name of ['usecases', 'results']) {
    ajv.addSchema(JSON.parse(readFileSync(new URL(`schemas/${name}.schema.json`, plugin), 'utf8')), name);
  }
  const code = standaloneCode.default(ajv, { validateUseCases: 'usecases', validateResults: 'results' });
  const result = await build({
    stdin: { contents: code, resolveDir: process.cwd() },
    bundle: true, format: 'esm', platform: 'node', write: false,
    banner: { js: '// Generated from schemas/ by "npm run build". Do not edit.' },
  });
  return result.outputFiles[0].text;
}

export const target = new URL('scripts/lib/validators.mjs', plugin);
if (process.argv[1]?.endsWith('build-validators.mjs')) {
  writeFileSync(target, await generate());
  console.log('Wrote scripts/lib/validators.mjs');
}

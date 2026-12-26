// The only way qa-mentor changes .qa-mentor/usecases.json, so IDs and user decisions are never lost.
import { existsSync, rmSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import { cli, DRAFT, fail, isObject, loadUseCases, readJson, ROOT, saveUseCases, USE_CASES } from './lib/store.mjs';

const HELP = `Usage: node usecases.mjs <command>
  list [status]        Show use cases by feature
  validate             Check usecases.json against the schema
  add                  Add the new use cases in .qa-mentor/draft.json (always unconfirmed)
  answer               Save the user's answers in .qa-mentor/draft.json, all together or not at all:
                       { "confirm": ["UC-001"], "reject": ["UC-002"], "correct": { "UC-003": { "expected": "..." } } }`;

function checkFiles(files, title) {
  if (!Array.isArray(files)) return; // the schema reports this one
  for (const f of files) {
    const rel = relative(ROOT, resolve(ROOT, String(f)));
    if (rel.startsWith('..') || isAbsolute(rel)) fail(`"${title}": ${f} is outside the project.`);
    if (!existsSync(resolve(ROOT, String(f)))) fail(`"${title}": ${f} does not exist.`);
  }
}

const key = (u) => `${u.feature}|${u.title}`.toLowerCase().replace(/\s+/g, ' ').trim();

function add() {
  const draft = readJson(DRAFT);
  if (!Array.isArray(draft) || !draft.every(isObject)) fail('draft.json must be a list of use cases.');
  const data = loadUseCases();
  const known = new Map(data.useCases.map((u) => [key(u), u.id]));
  let next = Math.max(0, ...data.useCases.map((u) => Number(u.id.slice(3)))) + 1;
  const added = [], skipped = [];
  for (const { id: _id, status: _status, ...fields } of draft) {
    if (known.has(key(fields))) { skipped.push(`${known.get(key(fields))} ${fields.title}`); continue; }
    checkFiles(fields.files, fields.title);
    const useCase = { id: `UC-${String(next++).padStart(3, '0')}`, ...fields, status: 'unconfirmed' };
    known.set(key(useCase), useCase.id);
    data.useCases.push(useCase);
    added.push(useCase.id);
  }
  saveUseCases(data);
  rmSync(DRAFT);
  console.log(`Added ${added.length}${added.length ? `: ${added.join(', ')}` : ''}`);
  if (skipped.length) console.log(`Already known, left unchanged:\n  ${skipped.join('\n  ')}`);
}

function answer() {
  const draft = readJson(DRAFT);
  const { confirm = [], reject = [], correct = {}, ...other } = isObject(draft) ? draft : { other: true };
  if (Object.keys(other).length || !Array.isArray(confirm) || !Array.isArray(reject) || !isObject(correct)) {
    fail('draft.json must look like { "confirm": [ids], "reject": [ids], "correct": { "id": { changed fields } } }.');
  }
  const data = loadUseCases();
  const find = (id) => data.useCases.find((u) => u.id === id) ?? fail(`Nothing was saved. There is no use case ${id}.`);
  for (const id of reject) {
    if (confirm.includes(id) || Object.hasOwn(correct, id)) fail(`Nothing was saved. ${id} is both rejected and confirmed or corrected.`);
  }

  for (const [id, change] of Object.entries(correct)) {
    const useCase = find(id);
    if (!isObject(change)) fail(`Nothing was saved. The correction of ${id} must be an object.`);
    const { id: _id, status: _status, ...fields } = change;
    if (fields.files) checkFiles(fields.files, useCase.title);
    Object.assign(useCase, fields);
    if (useCase.question === null) delete useCase.question;
  }
  // A correction in the user's own words also confirms the use case.
  const confirmed = [...new Set([...confirm, ...Object.keys(correct)])];
  const open = confirmed.map(find).filter((u) => u.question);
  if (open.length) {
    fail('Nothing was saved. These still have an open question. Leave them out and ask the user, or put the agreed behaviour in "correct" with "question": null:\n'
      + open.map((u) => `  ${u.id} ${u.question}`).join('\n'));
  }
  for (const id of confirmed) find(id).status = 'confirmed';
  for (const id of reject) find(id).status = 'rejected';
  saveUseCases(data);
  rmSync(DRAFT);
  list([]);
}

function list([status]) {
  const { useCases } = loadUseCases();
  const shown = useCases.filter((u) => !status || u.status === status);
  for (const feature of new Set(shown.map((u) => u.feature))) {
    console.log(`\n${feature}`);
    for (const u of shown.filter((x) => x.feature === feature)) {
      console.log(`  ${u.id} [${u.status}, ${u.priority}] ${u.title}\n    Expected: ${u.expected}`);
      if (u.question) console.log(`    Question: ${u.question}`);
    }
  }
  const count = (s) => useCases.filter((u) => u.status === s).length;
  console.log(`\n${useCases.length} use cases: ${count('confirmed')} confirmed, ${count('unconfirmed')} unconfirmed, ${count('rejected')} rejected`);
}

await cli({
  list,
  validate: () => {
    if (!existsSync(USE_CASES)) fail('.qa-mentor/usecases.json does not exist yet.');
    console.log(`Valid: ${loadUseCases().useCases.length} use cases`);
  },
  add,
  answer,
}, HELP);

// The rules for the user's answers. The chat and the review page both use them.
import { existsSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import { fail, isObject, ROOT } from './store.mjs';

export function checkFiles(files, title) {
  if (!Array.isArray(files)) return; // the schema reports this one
  for (const f of files) {
    const rel = relative(ROOT, resolve(ROOT, String(f)));
    if (rel.startsWith('..') || isAbsolute(rel)) fail(`"${title}": ${f} is outside the project.`);
    if (!existsSync(resolve(ROOT, String(f)))) fail(`"${title}": ${f} does not exist.`);
  }
}

/** Changes the use cases in `data`. The caller saves them, so one mistake means that nothing is saved. */
export function applyAnswers(data, answers) {
  const { confirm = [], reject = [], correct = {}, ...other } = isObject(answers) ? answers : { other: true };
  if (Object.keys(other).length || !Array.isArray(confirm) || !Array.isArray(reject) || !isObject(correct)) {
    fail('The answers must look like { "confirm": [ids], "reject": [ids], "correct": { "id": { changed fields } } }.');
  }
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
}

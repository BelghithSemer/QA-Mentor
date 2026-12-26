// Gives a cause to failures the runner has seen, and shows where every feature stands.
import { rmSync } from 'node:fs';
import { cli, DRAFT, fail, isObject, loadPending, loadResults, loadUseCases, readJson, sameTest, savePending, saveResults } from './lib/store.mjs';
import { summarize } from './lib/summary.mjs';

const HELP = `Usage: node results.mjs <command>
  explain              Save the causes in .qa-mentor/draft.json for tests that failed twice
  summary              Show working, broken and untested features
  validate             Check results.json against the schema`;

const FIELDS = ['cause', 'severity', 'expected', 'actual', 'reproduce', 'suggestedFix', 'lesson'];

function explain() {
  const draft = readJson(DRAFT);
  if (!Array.isArray(draft) || !draft.every(isObject)) fail('draft.json must be a list of explanations.');
  const data = loadResults();
  let pending = loadPending();
  for (const item of draft) {
    const name = `${item.useCaseId} ${item.test}`;
    const seen = pending.find((p) => sameTest(p, item));
    if (!seen) fail(`Nothing was saved. ${name} is not a failure that the runner saw twice. Run it first.`);
    const unknown = Object.keys(item).filter((k) => !FIELDS.includes(k) && k !== 'useCaseId' && k !== 'test');
    if (unknown.length) fail(`Nothing was saved. ${name} has unknown fields: ${unknown.join(', ')}.`);
    if (item.cause === 'flaky') fail(`Nothing was saved. ${name} failed twice in a row, so it is not flaky.`);
    const { errors: _errors, passedBefore: _before, evidence, ...facts } = seen;
    data.results.push({ ...facts, result: 'failed', ...Object.fromEntries(FIELDS.filter((f) => f in item).map((f) => [f, item[f]])), evidence });
    pending = pending.filter((p) => p !== seen);
  }
  saveResults(data);
  savePending(pending);
  rmSync(DRAFT);
  console.log(`Saved ${draft.length}.`);
  summary();
}

function summary() {
  const { features, counts } = summarize(loadUseCases().useCases, loadResults().results, loadPending());
  const label = { working: 'WORKING', broken: 'BROKEN', unclear: 'NOT SURE', untested: 'NOT TESTED', unconfirmed: 'SKIPPED, not confirmed' };
  for (const f of features) {
    console.log(`\n${f.name}: ${label[f.state]}`);
    for (const u of f.useCases) {
      const causes = u.problems.map((r) => `${r.type} ${r.cause ?? 'needs a cause'}`).join(', ');
      const types = u.types.length ? ` (${u.types.join(' + ')})` : '';
      console.log(`  ${u.id} ${label[u.state]}${causes ? `: ${causes}` : types} - ${u.title}`);
    }
  }
  console.log(`\nFeatures: ${counts.working} working, ${counts.broken} broken, ${counts.unclear} not sure, ${counts.untested} not fully tested`);
}

await cli({
  explain,
  summary,
  validate: () => console.log(`Valid: ${loadResults().results.length} results`),
}, HELP);
